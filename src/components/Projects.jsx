import React, { useState, useEffect, useRef } from 'react';
import { projects } from '../lib/projects';

const techTagClass =
  'mr-2 mb-2 inline-block rounded-[5px] border border-line px-2.5 py-1 text-ink';

const projectLinkClass =
  'mr-4 inline-block cursor-pointer rounded-[5px] border border-gold bg-transparent px-3 py-2 font-bold text-gold no-underline transition-colors duration-200 ease-out-quart hover:bg-gold hover:text-space focus-visible:bg-gold focus-visible:text-space focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold';

const projectLinksClass = 'mt-auto border-t border-line pt-4';

const techUsedClass = 'my-4 text-[0.9rem] text-muted';

const Projects = () => {
  const [selectedProject, setSelectedProject] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (showModal && !dialog.open) dialog.showModal();
    else if (!showModal && dialog.open) dialog.close();
  }, [showModal]);
  
  // Lock/unlock body scroll when modal opens/closes
  useEffect(() => {
    if (showModal) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'auto';
    }
    
    return () => {
      document.body.style.overflow = 'auto';
    };
  }, [showModal]);
  
  
  // Reverse the projects array for display
  const reversedProjects = [...projects].reverse();
  
  const openProjectDetails = (project) => {
    setSelectedProject(project);
    setShowModal(true);
  };
  
  const closeModal = () => {
    setShowModal(false);
  };
  
  return (
    <section id="projects" className="relative min-h-screen bg-space/50 px-5 py-20">
      <div className="relative z-[1] mx-auto max-w-[1200px]">
        <h2 className="mb-12 text-center text-[3rem] font-bold text-gold max-md:mb-8 max-md:text-[2.5rem]">
          My Projects
        </h2>
        
        <div className="mb-10 grid grid-cols-[repeat(auto-fill,minmax(350px,1fr))] gap-[30px] max-md:grid-cols-1">
          {reversedProjects.map((project) => (
            <div
              key={project.slug}
              id={project.slug}
              onClick={() => openProjectDetails(project)}
              className="flex h-full scroll-mt-8 cursor-pointer flex-col overflow-hidden rounded-[10px] border border-gold/15 bg-surface transition-[border-color] duration-200 ease-out-quart hover:border-gold/40"
            >
              <div className="h-[220px] w-full overflow-hidden border-b border-line">
                {project.media.type === 'video' ? (
                  <video
                    className="h-full w-full object-cover"
                    src={project.media.src}
                    poster={project.media.poster}
                    muted
                    loop
                    playsInline
                    preload="none"
                    onMouseEnter={(e) => e.currentTarget.play().catch(() => {})}
                    onMouseLeave={(e) => {
                      e.currentTarget.pause();
                      e.currentTarget.currentTime = 0;
                    }}
                  />
                ) : (
                  <img
                    className="h-full w-full object-cover"
                    src={project.media.src}
                    alt={project.title}
                  />
                )}
              </div>
              
              <div className="flex grow flex-col p-6">
                <h3 className="mb-3 text-[1.6rem] leading-tight font-bold text-gold">
                  {project.title}
                </h3>
                <div className="mb-4 grow">
                  <p className="line-clamp-4 leading-[1.6] text-ink">{project.description}</p>
                </div>
                
                <div className={techUsedClass}>
                  {project.tech.slice(0, 4).map((tech, techIndex) => (
                    <span key={techIndex} className={techTagClass}>{tech}</span>
                  ))}
                  {project.tech.length > 4 && <span className={techTagClass}>+{project.tech.length - 4} more</span>}
                </div>
                
                <div className={projectLinksClass}>
                  <button
                    type="button"
                    className={projectLinkClass}
                    onClick={(e) => {
                      e.stopPropagation();
                      openProjectDetails(project);
                    }}
                  >
                    View Details
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
        
        <dialog
          ref={dialogRef}
          aria-labelledby="project-dialog-title"
          onClose={closeModal}
          // Mouse down, not click: a text selection released over the backdrop targets the dialog.
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
          className="m-auto max-h-[90vh] w-[calc(100%-40px)] max-w-[900px] overflow-y-auto rounded-[10px] border border-gold/30 bg-surface p-0 text-ink backdrop:bg-space/85 max-md:max-h-[80vh] transition-[opacity,translate,display,overlay] transition-discrete duration-300 ease-out-quart starting:open:translate-y-2 starting:open:opacity-0 motion-reduce:transition-none"
        >
            {selectedProject && (
              <>
                <div className="flex items-center justify-between gap-4 border-b border-line p-5">
                  <h3 id="project-dialog-title" className="m-0 text-[2rem] leading-tight font-bold text-gold max-md:text-[1.6rem]">{selectedProject.title}</h3>
                  <button
                    type="button"
                    aria-label="Close project details"
                    onClick={closeModal}
                    className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-[5px] border-none bg-transparent text-ink transition-colors duration-200 ease-out-quart hover:text-gold focus-visible:text-gold focus-visible:outline-2 focus-visible:outline-gold"
                  >
                    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                      <path d="M5 5l14 14M19 5L5 19" />
                    </svg>
                  </button>
                </div>
                
                <div className="p-5">
                  <div className="mb-5 h-[400px] w-full max-md:h-[250px]">
                    {selectedProject.media.type === 'video' ? (
                      <video
                        className="h-full w-full rounded-[5px] object-cover"
                        src={selectedProject.media.src}
                        poster={selectedProject.media.poster}
                        controls
                        autoPlay
                        muted
                        playsInline
                      />
                    ) : (
                      <img
                        className="h-full w-full rounded-[5px] object-cover"
                        src={selectedProject.media.src}
                        alt={selectedProject.title}
                      />
                    )}
                  </div>
                  
                  <p className="mb-5 leading-[1.8] text-ink">{selectedProject.description}</p>
                  
                  <div className={techUsedClass}>
                    <h4 className="mb-2.5 font-bold text-ink">Technologies Used:</h4>
                    {selectedProject.tech.map((tech, techIndex) => (
                      <span key={techIndex} className={techTagClass}>{tech}</span>
                    ))}
                  </div>
                </div>
                
                <div className="flex items-center justify-between border-t border-line p-5 max-md:flex-col max-md:gap-[15px]">
                  <div className="text-muted">Click outside or press Esc to close</div>
                  
                  <div>
                    {selectedProject.links.map((link, linkIndex) => (
                      <a 
                        key={linkIndex} 
                        href={link.url} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className={projectLinkClass}
                      >
                        {link.text}
                      </a>
                    ))}
                  </div>
                </div>
              </>
            )}
        </dialog>
      </div>
    </section>
  );
};

export default Projects;
