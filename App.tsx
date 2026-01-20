import React, { useState, useEffect, useCallback, useRef } from 'react';
import ReactCrop, { type Crop, type PixelCrop } from 'react-image-crop';
import { 
  Upload, 
  Download, 
  RefreshCcw, 
  Image as ImageIcon,
  ChevronRight,
  AlertCircle,
  Plus,
  Settings2,
  Check,
  ZoomIn,
  ZoomOut,
  Maximize,
  Scissors
} from 'lucide-react';
import ApiKeyModal from './components/ApiKeyModal';
import { Spinner } from './components/Spinner';
import { AppStep, PassportStandard, PaperSize, ColorOption } from './types';
import { PASSPORT_STANDARDS, PAPER_SIZES, BACKGROUND_COLORS } from './constants';
import { processImageWithGemini } from './services/geminiService';
import { readFileToBase64, generateLayout, MarginConfig, GapConfig, getCroppedImg } from './utils/imageUtils';

const App: React.FC = () => {
  // State
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [step, setStep] = useState<AppStep>(AppStep.API_KEY);
  
  // Image States
  const [tempImage, setTempImage] = useState<string | null>(null); // For cropping
  const [originalImage, setOriginalImage] = useState<string | null>(null); // Final cropped input
  const [processedImage, setProcessedImage] = useState<string | null>(null); // AI Output
  
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [finalLayoutUrl, setFinalLayoutUrl] = useState<string | null>(null);

  // Cropping State
  const [crop, setCrop] = useState<Crop>();
  const [completedCrop, setCompletedCrop] = useState<PixelCrop>();
  const imgRef = useRef<HTMLImageElement>(null);

  // Configuration State
  const [selectedStandard, setSelectedStandard] = useState<PassportStandard>(PASSPORT_STANDARDS[0]);
  const [selectedPaper, setSelectedPaper] = useState<PaperSize>(PAPER_SIZES[0]);
  const [selectedColor, setSelectedColor] = useState<ColorOption>(BACKGROUND_COLORS[0]); // Defaults to White
  
  // Advanced Layout State
  const [margins, setMargins] = useState<MarginConfig>({ top: 10, bottom: 10, left: 10, right: 10 });
  const [gaps, setGaps] = useState<GapConfig>({ x: 2, y: 2 });
  
  // View State
  const [zoomLevel, setZoomLevel] = useState<number>(1);

  // Handle API Key Submission
  const handleApiKeySubmit = (key: string) => {
    setApiKey(key);
    sessionStorage.setItem('gemini_api_key', key);
    setStep(AppStep.UPLOAD);
  };

  // Check for existing session key
  useEffect(() => {
    const storedKey = sessionStorage.getItem('gemini_api_key');
    if (storedKey) {
      setApiKey(storedKey);
      setStep(AppStep.UPLOAD);
    }
  }, []);

  // Handle File Upload
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      try {
        const base64 = await readFileToBase64(file);
        setTempImage(base64);
        setStep(AppStep.CROP); // Go to Crop Step instead of Upload Preview
      } catch (err) {
        setError('Failed to read image file.');
      }
    }
  };

  // Handle Crop Confirmation
  const handleCropConfirm = async () => {
    if (imgRef.current && completedCrop) {
        try {
            const croppedBase64 = getCroppedImg(imgRef.current, completedCrop);
            setOriginalImage(croppedBase64);
            setStep(AppStep.UPLOAD); // Proceed to "Ready to Process" screen
        } catch (e) {
            console.error(e);
            setError("Failed to crop image.");
        }
    } else {
        // If no crop, just use original
        setOriginalImage(tempImage);
        setStep(AppStep.UPLOAD);
    }
  };

  // Logic to handle color selection and trigger re-processing if needed
  const handleColorSelect = async (color: ColorOption) => {
    if (selectedColor.id === color.id) return;
    
    setSelectedColor(color);

    // If we are already in Editor mode, we need to regenerate the photo with the new background color
    if (step === AppStep.EDITOR && originalImage && apiKey) {
        setIsProcessing(true);
        setError(null);
        // We use a temp processing state to show spinner
        try {
             const result = await processImageWithGemini(
                apiKey, 
                originalImage, 
                selectedStandard.description,
                color.name,
                color.hex
            );
            setProcessedImage(result);
        } catch (err: any) {
            console.error(err);
            setError("Failed to update background color. Please try again.");
        } finally {
            setIsProcessing(false);
        }
    }
  };

  // Process Image with AI (Initial Call)
  const handleProcessImage = async () => {
    if (!apiKey || !originalImage) return;

    setIsProcessing(true);
    setError(null);
    setStep(AppStep.PROCESSING);

    try {
      const result = await processImageWithGemini(
          apiKey, 
          originalImage, 
          selectedStandard.description,
          selectedColor.name,
          selectedColor.hex
      );
      setProcessedImage(result);
      setStep(AppStep.EDITOR);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'AI processing failed. Please try again.');
      setStep(AppStep.UPLOAD);
    } finally {
      setIsProcessing(false);
    }
  };

  // Generate Final Layout
  const updateLayout = useCallback(async () => {
    if (!processedImage) return;
    try {
      const layoutUrl = await generateLayout(
          processedImage, 
          selectedPaper, 
          selectedStandard, 
          selectedColor.hex,
          margins,
          gaps
      );
      setFinalLayoutUrl(layoutUrl);
    } catch (err) {
      console.error('Layout generation failed', err);
    }
  }, [processedImage, selectedPaper, selectedStandard, selectedColor, margins, gaps]);

  useEffect(() => {
    if (step === AppStep.EDITOR || step === AppStep.DOWNLOAD) {
      updateLayout();
    }
  }, [step, updateLayout, processedImage]); // Added processedImage dependency


  // --- Helper for Margins ---
  const updateMargin = (key: keyof MarginConfig, value: number) => {
    setMargins(prev => ({ ...prev, [key]: value }));
  };
  
  const updateGap = (key: keyof GapConfig, value: number) => {
    setGaps(prev => ({ ...prev, [key]: value }));
  };


  // --- Render Steps ---

  const renderCropStep = () => (
     <div className="max-w-4xl mx-auto flex flex-col items-center animate-fade-in">
        <h2 className="text-2xl font-bold text-slate-800 mb-2">Crop Your Photo</h2>
        <p className="text-slate-500 mb-6">Drag to adjust the frame. Ensure head and shoulders are visible with some headroom.</p>
        
        <div className="bg-slate-800 p-4 rounded-xl shadow-lg mb-6 overflow-hidden max-h-[60vh]">
            {tempImage && (
                <ReactCrop 
                    crop={crop} 
                    onChange={(c) => setCrop(c)} 
                    onComplete={(c) => setCompletedCrop(c)}
                    aspect={undefined} // Free aspect ratio for flexibility, or set to 3/4 etc.
                >
                    <img 
                        ref={imgRef} 
                        src={tempImage} 
                        alt="Crop me" 
                        style={{ maxHeight: '55vh' }}
                        onLoad={(e) => {
                            // Set initial crop to center 80%
                            const { width, height } = e.currentTarget;
                            const cropSize = Math.min(width, height) * 0.8;
                            setCrop({
                                unit: 'px',
                                x: (width - cropSize) / 2,
                                y: (height - cropSize) / 2,
                                width: cropSize,
                                height: cropSize
                            });
                        }}
                    />
                </ReactCrop>
            )}
        </div>

        <div className="flex space-x-4">
             <button 
                onClick={() => {
                    setTempImage(null);
                    setStep(AppStep.UPLOAD);
                }}
                className="px-6 py-3 rounded-full text-slate-600 font-medium hover:bg-slate-200"
            >
                Cancel
            </button>
            <button 
                onClick={handleCropConfirm}
                className="bg-blue-600 text-white px-8 py-3 rounded-full font-bold hover:bg-blue-700 shadow-lg flex items-center"
            >
                <Scissors size={18} className="mr-2" /> Crop & Continue
            </button>
        </div>
     </div>
  );

  const renderUpload = () => (
    <div className="max-w-2xl mx-auto text-center animate-fade-in">
      <h1 className="text-4xl font-extrabold text-slate-800 mb-2">Create Professional Passport Photos</h1>
      <p className="text-slate-500 mb-10">AI-powered, private, and free with your own key.</p>
      
      {!originalImage ? (
        <div className="bg-white p-10 rounded-3xl shadow-xl border-2 border-dashed border-slate-200 hover:border-blue-400 transition-colors relative group">
            <input 
            type="file" 
            accept="image/*" 
            onChange={handleFileUpload} 
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
            />
            <div className="flex flex-col items-center justify-center space-y-4">
            <div className="w-20 h-20 bg-blue-50 text-blue-500 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform">
                <Upload size={32} />
            </div>
            <div>
                <h3 className="text-lg font-semibold text-slate-700">Click or Drag & Drop to Upload</h3>
                <p className="text-slate-400 text-sm mt-1">Supports JPG, PNG (Max 10MB)</p>
            </div>
            </div>
        </div>
      ) : (
        <div className="mt-8">
           <div className="flex justify-center mb-6 relative">
              <img src={originalImage} alt="Preview" className="h-48 rounded-lg shadow-md object-cover border-4 border-white" />
              <button 
                onClick={() => setOriginalImage(null)} 
                className="absolute -right-4 top-0 bg-red-100 text-red-600 p-2 rounded-full hover:bg-red-200 shadow-sm"
                title="Remove Image"
              >
                  <RefreshCcw size={16} />
              </button>
           </div>
           
           <div className="max-w-md mx-auto mb-8 text-center text-slate-500">
              <p>Image cropped and ready to process. Default background is <strong>White</strong>.</p>
           </div>

           <button 
            onClick={handleProcessImage}
            className="bg-slate-900 text-white px-8 py-4 rounded-full font-bold text-lg hover:bg-slate-800 transition-all shadow-lg hover:shadow-xl flex items-center mx-auto"
           >
             Generate Photo <ChevronRight className="ml-2" />
           </button>
        </div>
      )}

      {error && (
        <div className="mt-6 p-4 bg-red-50 text-red-600 rounded-lg flex items-center justify-center max-w-md mx-auto">
          <AlertCircle size={20} className="mr-2" />
          {error}
        </div>
      )}
    </div>
  );

  const renderProcessing = () => (
    <div className="flex flex-col items-center justify-center h-[60vh] animate-fade-in">
      <Spinner />
      <h2 className="mt-8 text-2xl font-bold text-slate-800">Processing...</h2>
      <p className="text-slate-500 mt-2">Applying {selectedColor.name} background and retouching.</p>
    </div>
  );

  const renderEditor = () => (
    <div className="flex flex-col h-[calc(100vh-100px)]">
      {/* Overlay Spinner for re-processing */}
      {isProcessing && (
          <div className="absolute inset-0 z-50 bg-white/80 backdrop-blur-sm flex flex-col items-center justify-center rounded-2xl">
              <Spinner />
              <p className="text-slate-600 font-medium mt-4">Updating background color...</p>
          </div>
      )}

      <div className="flex-1 overflow-hidden flex flex-col md:flex-row bg-white rounded-2xl shadow-xl border border-slate-100 relative">
        
        {/* Sidebar Controls */}
        <div className="w-full md:w-80 bg-slate-50 border-r border-slate-200 p-6 overflow-y-auto scrollbar-thin">
           <h3 className="font-bold text-slate-800 mb-6 flex items-center">
             <Settings2 size={18} className="mr-2" /> Customize
           </h3>

           <div className="space-y-8">
              
              {/* 1. Background Color */}
              <div>
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 block">Background</label>
                <div className="flex flex-wrap gap-2">
                  {BACKGROUND_COLORS.map(c => (
                    <button
                      key={c.id}
                      onClick={() => handleColorSelect(c)}
                      className={`relative w-8 h-8 rounded-full border-2 transition-all ${selectedColor.hex === c.hex ? 'border-blue-600 scale-110 shadow-md' : 'border-slate-300'}`}
                      style={{ backgroundColor: c.hex }}
                      title={c.name}
                    >
                        {selectedColor.hex === c.hex && <Check size={14} className={`absolute inset-0 m-auto ${c.id === 'white' ? 'text-slate-800' : 'text-white'}`} />}
                    </button>
                  ))}
                  <label className={`w-8 h-8 rounded-full border-2 flex items-center justify-center overflow-hidden relative shadow-sm cursor-pointer hover:scale-105 transition-all ${!BACKGROUND_COLORS.find(c => c.hex.toLowerCase() === selectedColor.hex.toLowerCase()) ? 'border-blue-600' : 'border-slate-300'}`}>
                     <input 
                        type="color" 
                        className="opacity-0 absolute inset-0 w-full h-full cursor-pointer p-0 border-0"
                        value={selectedColor.hex}
                        onChange={(e) => handleColorSelect({ id: 'custom', hex: e.target.value, name: 'Custom' })}
                      />
                     <div className="absolute inset-0 bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 opacity-20 hover:opacity-100 transition-opacity" />
                     <Plus size={12} className="text-slate-600 z-10 pointer-events-none" />
                  </label>
                </div>
              </div>

              {/* 2. Paper & Standard */}
              <div className="space-y-4">
                 <div>
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 block">Standard</label>
                    <select 
                    className="w-full p-2 bg-white rounded-lg border border-slate-200 text-sm focus:border-blue-500 outline-none"
                    value={selectedStandard.id}
                    onChange={(e) => setSelectedStandard(PASSPORT_STANDARDS.find(s => s.id === e.target.value) || PASSPORT_STANDARDS[0])}
                    >
                    {PASSPORT_STANDARDS.map(s => (
                        <option key={s.id} value={s.id}>{s.country} ({s.width}x{s.height}mm)</option>
                    ))}
                    </select>
                </div>
                <div>
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 block">Paper Size</label>
                    <select 
                    className="w-full p-2 bg-white rounded-lg border border-slate-200 text-sm focus:border-blue-500 outline-none"
                    value={selectedPaper.id}
                    onChange={(e) => setSelectedPaper(PAPER_SIZES.find(s => s.id === e.target.value) || PAPER_SIZES[0])}
                    >
                    {PAPER_SIZES.map(p => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                    </select>
                </div>
              </div>

              {/* 3. Margins */}
              <div className="bg-slate-100 p-4 rounded-xl border border-slate-200">
                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Page Margins (mm)</h4>
                
                <div className="grid grid-cols-2 gap-3 mb-2">
                    <div>
                        <label className="text-[10px] uppercase text-slate-400 font-semibold">Top</label>
                        <input type="range" min="0" max="50" value={margins.top} onChange={(e) => updateMargin('top', Number(e.target.value))} className="w-full h-1.5 bg-slate-300 rounded-lg appearance-none cursor-pointer accent-blue-600" />
                    </div>
                    <div>
                        <label className="text-[10px] uppercase text-slate-400 font-semibold">Bottom</label>
                        <input type="range" min="0" max="50" value={margins.bottom} onChange={(e) => updateMargin('bottom', Number(e.target.value))} className="w-full h-1.5 bg-slate-300 rounded-lg appearance-none cursor-pointer accent-blue-600" />
                    </div>
                    <div>
                        <label className="text-[10px] uppercase text-slate-400 font-semibold">Left</label>
                        <input type="range" min="0" max="50" value={margins.left} onChange={(e) => updateMargin('left', Number(e.target.value))} className="w-full h-1.5 bg-slate-300 rounded-lg appearance-none cursor-pointer accent-blue-600" />
                    </div>
                    <div>
                        <label className="text-[10px] uppercase text-slate-400 font-semibold">Right</label>
                        <input type="range" min="0" max="50" value={margins.right} onChange={(e) => updateMargin('right', Number(e.target.value))} className="w-full h-1.5 bg-slate-300 rounded-lg appearance-none cursor-pointer accent-blue-600" />
                    </div>
                </div>
              </div>

               {/* 4. Spacing */}
               <div className="bg-slate-100 p-4 rounded-xl border border-slate-200">
                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Photo Spacing (mm)</h4>
                <div className="space-y-3">
                    <div>
                        <div className="flex justify-between text-xs mb-1 text-slate-600"><span>Horizontal</span> <span>{gaps.x}mm</span></div>
                        <input type="range" min="0" max="20" step="0.5" value={gaps.x} onChange={(e) => updateGap('x', Number(e.target.value))} className="w-full h-1.5 bg-slate-300 rounded-lg appearance-none cursor-pointer accent-blue-600" />
                    </div>
                    <div>
                        <div className="flex justify-between text-xs mb-1 text-slate-600"><span>Vertical</span> <span>{gaps.y}mm</span></div>
                        <input type="range" min="0" max="20" step="0.5" value={gaps.y} onChange={(e) => updateGap('y', Number(e.target.value))} className="w-full h-1.5 bg-slate-300 rounded-lg appearance-none cursor-pointer accent-blue-600" />
                    </div>
                </div>
              </div>

           </div>
        </div>

        {/* Main Preview Area */}
        <div className="flex-1 bg-slate-200 overflow-hidden relative flex flex-col">
           {/* Canvas Container */}
           <div className="flex-1 overflow-auto flex items-center justify-center p-8">
                {finalLayoutUrl ? (
                    <div 
                        className="shadow-2xl bg-white transition-transform duration-200 ease-out origin-center"
                        style={{ transform: `scale(${zoomLevel})` }}
                    >
                    <img src={finalLayoutUrl} alt="Final Layout" className="max-w-none" style={{ maxHeight: '80vh' }} />
                    </div>
                ) : (
                    <Spinner />
                )}
           </div>
           
           {/* Zoom Controls Overlay */}
           <div className="absolute bottom-6 left-1/2 transform -translate-x-1/2 bg-white/90 backdrop-blur border border-slate-200 shadow-lg rounded-full px-4 py-2 flex items-center space-x-4 z-10">
                <button onClick={() => setZoomLevel(z => Math.max(0.2, z - 0.2))} className="p-1 hover:bg-slate-100 rounded-full text-slate-600" title="Zoom Out">
                    <ZoomOut size={20} />
                </button>
                <span className="text-xs font-medium text-slate-500 w-12 text-center">{Math.round(zoomLevel * 100)}%</span>
                <button onClick={() => setZoomLevel(z => Math.min(3, z + 0.2))} className="p-1 hover:bg-slate-100 rounded-full text-slate-600" title="Zoom In">
                    <ZoomIn size={20} />
                </button>
                 <div className="w-px h-4 bg-slate-300 mx-2"></div>
                 <button onClick={() => setZoomLevel(1)} className="p-1 hover:bg-slate-100 rounded-full text-slate-600" title="Fit Screen">
                    <Maximize size={16} />
                </button>
           </div>
           
           <div className="absolute top-4 right-4">
             <button 
               onClick={() => window.open(originalImage!, '_blank')}
               className="bg-white/90 backdrop-blur text-slate-600 px-3 py-1 rounded text-xs font-medium hover:bg-white shadow-sm"
             >
               View Original
             </button>
           </div>
        </div>
      </div>

      <div className="mt-6 flex justify-between items-center px-4">
        <button 
          onClick={() => setStep(AppStep.UPLOAD)}
          className="text-slate-500 hover:text-slate-800 font-medium px-4 py-2"
        >
          Start Over
        </button>
        <button 
          onClick={() => {
            if (finalLayoutUrl) {
               const link = document.createElement('a');
               link.download = `nanopassport-${selectedStandard.id}-${Date.now()}.png`;
               link.href = finalLayoutUrl;
               link.click();
            }
          }}
          className="bg-green-600 hover:bg-green-700 text-white px-8 py-3 rounded-xl font-bold text-lg shadow-lg hover:shadow-green-500/30 transition-all flex items-center"
        >
          <Download className="mr-2" size={20} /> Download HD
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-blue-200">
      {!apiKey && <ApiKeyModal onSubmit={handleApiKeySubmit} />}
      
      <nav className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center space-x-2">
           <div className="bg-blue-600 w-8 h-8 rounded-lg flex items-center justify-center text-white">
             <ImageIcon size={20} />
           </div>
           <span className="font-bold text-xl tracking-tight">NanoPassport <span className="font-light text-slate-400">Studio</span></span>
        </div>
        {apiKey && (
          <div className="flex items-center space-x-4">
            <div className="hidden md:flex space-x-1 text-sm font-medium">
              <span className={`px-3 py-1 rounded-full ${step === AppStep.UPLOAD || step === AppStep.CROP ? 'bg-blue-100 text-blue-700' : 'text-slate-400'}`}>1. Upload</span>
              <span className={`px-3 py-1 rounded-full ${step === AppStep.PROCESSING ? 'bg-blue-100 text-blue-700' : 'text-slate-400'}`}>2. AI Process</span>
              <span className={`px-3 py-1 rounded-full ${step === AppStep.EDITOR ? 'bg-blue-100 text-blue-700' : 'text-slate-400'}`}>3. Layout</span>
            </div>
            <button onClick={() => {
                sessionStorage.removeItem('gemini_api_key');
                setApiKey(null);
                setStep(AppStep.API_KEY);
            }} className="text-xs text-slate-400 hover:text-red-500 transition-colors">
              Reset Key
            </button>
          </div>
        )}
      </nav>

      <main className="container mx-auto px-4 py-8">
        {step === AppStep.UPLOAD && renderUpload()}
        {step === AppStep.CROP && renderCropStep()}
        {step === AppStep.PROCESSING && renderProcessing()}
        {(step === AppStep.EDITOR || step === AppStep.DOWNLOAD) && renderEditor()}
      </main>
    </div>
  );
};

export default App;