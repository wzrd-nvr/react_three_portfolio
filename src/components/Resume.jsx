import React, { useState } from 'react';

const Resume = () => {
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [debugMode, setDebugMode] = useState(false);
  
  // Path to your resume PDF
  const resumePath = import.meta.env.BASE_URL + "Angel_Nivar_Resume_Sep 2025.pdf";
  
  const handleLoadError = () => {
    setIsLoading(false);
    setHasError(true);
    console.error("Failed to load the PDF");
  };
  
  const toggleDebug = () => {
    setDebugMode(!debugMode);
  };
  
  return (
    <section id="resume" className="relative min-h-screen bg-space/50 px-5 py-20">
      <div className="relative z-[1] mx-auto flex max-w-[1200px] flex-col items-center">
        <h2 className="mb-8 text-center text-[3rem] font-bold text-gold max-md:text-[2.5rem]">My Resume</h2>
        
        <div className="mb-12 max-w-[800px] text-center">
          <p className="text-[1.2rem] leading-[1.8] text-ink [text-wrap:balance]">
            Below you'll find my professional resume highlighting my skills, 
            experience, and qualifications. Feel free to download a copy for your records.
          </p>
        </div>
        
        <div className="relative mx-auto h-[700px] w-full max-w-[900px] overflow-hidden rounded-[10px] border border-gold/20 bg-surface max-md:h-[500px]">
          {isLoading && (
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[1.2rem] text-ink">
              Loading resume...
            </div>
          )}
          {hasError && (
            <div className="absolute top-1/2 left-1/2 max-w-[80%] -translate-x-1/2 -translate-y-1/2 rounded-[10px] border border-coral/40 bg-panel p-8 text-center text-[1.2rem] text-coral">
              <p>Unable to load the resume PDF.</p>
              <p>Please ensure the PDF file is in the public folder.</p>
              <p>Click the download button below to view the resume.</p>
            </div>
          )}
          <iframe 
            className="h-full w-full border-none bg-white"
            src={resumePath}
            onLoad={() => setIsLoading(false)}
            onError={handleLoadError}
            title="Angel Nivar Resume"
            type="application/pdf"
          />
        </div>
        
        <a 
          href={resumePath} 
          download="Angel_Nivar_Resume.pdf"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-8 inline-block rounded-[5px] bg-gold px-8 py-4 font-bold text-space no-underline transition-colors duration-200 ease-out-quart hover:bg-gold-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
        >
          Download Resume
        </a>
        
        <div className="mt-2.5 text-center">
          <button 
            onClick={toggleDebug} 
            className="cursor-pointer border-none bg-transparent text-[0.8rem] text-faint underline underline-offset-2 transition-colors duration-200 ease-out-quart hover:text-ink focus-visible:text-ink"
          >
            {debugMode ? 'Hide Debug Info' : 'Show Debug Info'}
          </button>
        </div>
        
        <div
          className={`mt-8 mb-4 rounded-[5px] border border-line bg-panel p-4 text-left text-[0.9rem] text-ink ${
            debugMode ? 'block' : 'hidden'
          }`}
        >
          <p>Resume Path: {resumePath}</p>
          <p>Loading State: {isLoading ? 'Loading' : 'Not Loading'}</p>
          <p>Error State: {hasError ? 'Error' : 'No Error'}</p>
          <p>Notes on PDF display:</p>
          <ul className="mt-2.5 list-disc pl-5">
            <li>PDF must be in the public folder named "resume.pdf"</li>
            <li>Check your browser console for additional errors</li>
            <li>Some browsers have restrictions on iframe PDF embedding</li>
          </ul>
        </div>
      </div>
    </section>
  );
};

export default Resume;
