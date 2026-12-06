import React, { Suspense, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { useNavigate } from 'react-router-dom';
import GlobeScene from './Globe';

const Navigation = () => {
  const [hasInteracted, setHasInteracted] = useState(false);
  const [departing, setDeparting] = useState(false);
  const navigate = useNavigate();

  return (
    <div className="fixed top-0 left-0 w-full h-screen z-10">
      <div className="absolute w-full text-center z-5 top-[6%] max-md:top-[12%] pointer-events-none">
        <h1 className="text-[3.5rem] max-md:text-[2.25rem] font-bold mb-4 text-gold">
          Angel Nivar
        </h1>
      </div>
      
      <Canvas camera={{ position: [0, 0, 8], fov: 45 }} dpr={[1, 2]}>
        <Suspense fallback={null}>
          <GlobeScene
            onNavigate={navigate}
            onDeparture={() => setDeparting(true)}
            onInteract={() => setHasInteracted(true)}
          />
        </Suspense>
      </Canvas>

      <div
        className={`absolute inset-0 z-30 bg-night pointer-events-none transition-opacity duration-700 delay-300 ease-in ${
          departing ? 'opacity-100' : 'opacity-0'
        }`}
      />
      
      <p
        aria-hidden={hasInteracted}
        className={`absolute inset-x-0 bottom-[15%] max-md:bottom-[12.5rem] z-5 px-4 text-center text-[0.85rem] text-faint pointer-events-none transition-opacity duration-700 ease-out-quart ${
          hasInteracted ? 'opacity-0' : 'opacity-100'
        }`}
      >
        Drag to turn the Earth · select a marker to open a section
      </p>

      <div className="absolute w-full text-center z-5 bottom-[7%] max-md:bottom-[8.5rem] px-4 pointer-events-none">
        <p className="text-[1.2rem] max-md:text-[1rem] text-silver max-w-[800px] mx-auto animate-fade-in-up">
          Exploring the infinite possibilities of technology
        </p>
      </div>
    </div>
  );
};

export default Navigation;