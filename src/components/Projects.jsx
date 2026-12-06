import React, { useState, useEffect, useRef } from 'react';
import { projects } from '../lib/projects';

const techTagClass =
  'mr-2 mb-2 inline-block rounded-[15px] border border-gold/20 bg-gold/10 px-2.5 py-1 text-ink';

const projectLinkClass =
  'mr-4 inline-block cursor-pointer rounded-[5px] border border-gold bg-transparent px-3 py-2 font-bold text-gold no-underline transition-all duration-300 ease-[ease] hover:bg-gold hover:text-space focus-visible:bg-gold focus-visible:text-space';

const projectLinksClass = 'mt-auto border-t border-white/10 pt-4';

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
              className="flex h-full scroll-mt-8 flex-col overflow-hidden rounded-[10px] border border-gold/10 bg-surface shadow-[0_10px_20px_rgba(0,0,0,0.3)] transition-all duration-300 ease-[ease] hover:-translate-y-2.5 hover:border-gold/30 hover:shadow-[0_15px_30px_rgba(212,175,55,0.2)]"
            >
              <div className="group relative h-[220px] w-full overflow-hidden">
                {project.media.type === 'video' ? (
                  <video
                    className="h-full w-full object-cover transition-transform duration-500 ease-[ease] group-hover:scale-105"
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
                    className="h-full w-full object-cover transition-transform duration-500 ease-[ease] group-hover:scale-105"
                    src={project.media.src}
                    alt={project.title}
                  />
                )}
                <div className="absolute top-0 left-0 h-full w-full bg-[linear-gradient(to_bottom,rgba(0,0,0,0)_70%,rgba(0,0,0,0.8)_100%)]" />
              </div>
              
              <div className="flex grow flex-col p-6">
                <h3 className="relative mb-4 text-[1.6rem] font-bold text-gold after:absolute after:-bottom-2 after:left-0 after:h-[3px] after:w-10 after:bg-gold after:content-['']">
                  {project.title}
                </h3>
                <p className="mb-4 line-clamp-4 grow leading-[1.6] text-ink">{project.description}</p>
                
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
          className="m-auto max-h-[90vh] w-[calc(100%-40px)] max-w-[900px] overflow-y-auto rounded-[10px] border border-gold/30 bg-surface p-0 text-ink shadow-[0_15px_30px_rgba(0,0,0,0.3)] backdrop:bg-black/85 max-md:max-h-[80vh]"
        >
            {selectedProject && (
              <>
                <div className="flex items-center justify-between border-b border-white/10 p-5">
                  <h3 id="project-dialog-title" className="m-0 text-[2rem] font-bold text-gold">{selectedProject.title}</h3>
                  <button
                    type="button"
                    aria-label="Close project details"
                    onClick={closeModal}
                    className="cursor-pointer border-none bg-transparent text-[1.5rem] text-ink transition-all duration-300 ease-[ease] hover:text-gold"
                  >
                    ×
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
                    <h4 className="mb-2.5 font-bold text-gold">Technologies Used:</h4>
                    {selectedProject.tech.map((tech, techIndex) => (
                      <span key={techIndex} className={techTagClass}>{tech}</span>
                    ))}
                  </div>
                </div>
                
                <div className="flex items-center justify-between border-t border-white/10 p-5 max-md:flex-col max-md:gap-[15px]">
                  <div className="text-muted">Click outside or press Esc to close</div>
                  
                  <div className={projectLinksClass}>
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
