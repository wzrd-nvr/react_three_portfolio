import React, { Suspense, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Link, useNavigate } from 'react-router-dom';
import GlobeScene from './Globe';

const dropdownItemClass = 'block px-[15px] py-3 text-white transition-all duration-200 ease-[ease]';
const hoverClasses = {
  gold: 'hover:bg-gold/20 hover:text-gold',
  emerald: 'hover:bg-emerald/20 hover:text-emerald',
  coral: 'hover:bg-coral/20 hover:text-coral',
  github: 'hover:bg-github/20 hover:text-github',
  linkedin: 'hover:bg-linkedin/20 hover:text-linkedin',
};

const Navigation = () => {
  const [hasInteracted, setHasInteracted] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [departing, setDeparting] = useState(false);
  const navigate = useNavigate();

  return (
    <div className="fixed top-0 left-0 w-full h-screen z-10">
      <div className="absolute w-full text-center z-5 top-[6%] max-md:top-[12%] pointer-events-none">
        <h1 className="text-[3.5rem] max-md:text-[2.25rem] font-bold mb-4 text-gold">
          Angel Nivar
        </h1>
      </div>
      
      {/* Simple dropdown navigation */}
      <div className="absolute top-[30px] right-[30px] z-20">
        <button
          className="bg-surface/80 text-gold px-[15px] py-2.5 rounded-[5px] border border-gold/50 backdrop-blur-[10px] cursor-pointer flex items-center gap-[5px] font-sans text-[13.333px] leading-[normal] transition-all duration-300 ease-[ease] hover:bg-gold/30"
          aria-expanded={dropdownOpen}
          aria-controls="globe-navigation-menu"
          onClick={() => setDropdownOpen(!dropdownOpen)}
        >
          Menu
          <svg
            className={`transition-transform duration-300 ease-[ease] ${dropdownOpen ? 'rotate-180' : 'rotate-0'}`}
            xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16"
          >
            <path d="M7.247 11.14 2.451 5.658C1.885 5.013 2.345 4 3.204 4h9.592a1 1 0 0 1 .753 1.659l-4.796 5.48a1 1 0 0 1-1.506 0z"/>
          </svg>
        </button>
        <div
          id="globe-navigation-menu"
          inert={!dropdownOpen}
          className={`absolute top-[45px] right-0 bg-surface/95 rounded-[5px] border border-gold/50 backdrop-blur-[10px] w-[150px] shadow-[0_5px_15px_rgba(0,0,0,0.3)] overflow-hidden transition-all duration-300 ease-[ease] z-25 ${
            dropdownOpen ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 -translate-y-2.5 pointer-events-none'
          }`}
        >
          <Link to="/about" className={`${dropdownItemClass} ${hoverClasses.gold}`}>About</Link>
          <Link to="/projects" className={`${dropdownItemClass} ${hoverClasses.gold}`}>Projects</Link>
          <Link to="/goals" className={`${dropdownItemClass} ${hoverClasses.emerald}`}>Goals</Link>
          <Link to="/resume" className={`${dropdownItemClass} ${hoverClasses.emerald}`}>Resume</Link>
          <Link to="/contact" className={`${dropdownItemClass} ${hoverClasses.coral}`}>Contact</Link>
          <Link to="/trading" className={`${dropdownItemClass} ${hoverClasses.emerald}`}>Trading</Link>
          <a href="https://github.com/Lactoseandtolerance" target="_blank" rel="noopener noreferrer" className={`${dropdownItemClass} ${hoverClasses.github}`}>GitHub</a>
          <a href="https://www.linkedin.com/in/angel-nivar-a00740275/" target="_blank" rel="noopener noreferrer" className={`${dropdownItemClass} ${hoverClasses.linkedin}`}>LinkedIn</a>
        </div>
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
        className={`absolute inset-x-0 bottom-[15%] max-md:bottom-[22%] z-5 px-4 text-center text-[0.85rem] text-faint pointer-events-none transition-opacity duration-700 ease-out-quart ${
          hasInteracted ? 'opacity-0' : 'opacity-100'
        }`}
      >
        Drag to turn the Earth · select a marker to open a section
      </p>

      <div className="absolute w-full text-center z-5 bottom-[7%] max-md:bottom-[12%] px-4 pointer-events-none">
        <p className="text-[1.2rem] max-md:text-[1rem] text-silver max-w-[800px] mx-auto animate-fade-in-up">
          Exploring the infinite possibilities of technology
        </p>
      </div>
    </div>
  );
};

export default Navigation;