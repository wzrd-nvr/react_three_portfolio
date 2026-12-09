import React, { useEffect, useRef, useState } from "react";

const paragraphClass = "text-[1.2rem] leading-[1.8] mb-6 text-ink";

const panelClass = "rounded-[10px] border bg-panel/85";

const dividerClass = "my-20 border-t border-line";

const introClass =
  "text-[1.2rem] leading-[1.8] text-silver max-w-[70ch] mx-auto";

// Fixed column widths with centred rows, so a short last row (seven fashion photos) stays balanced.
const photoTileClass =
  "basis-[calc((100%-1rem)/2)] md:basis-[calc((100%-4.5rem)/4)]";

const photoButtonClass =
  "block w-full overflow-hidden rounded-[10px] border border-line bg-surface cursor-zoom-in transition-[border-color] duration-200 ease-out-quart hover:border-gold/50 focus-visible:border-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold";

const skills = [
  "Python",
  "JavaScript",
  "HTML",
  "CSS",
  "SQL",
  "React",
  "Three.js",
  "Data Visualization",
  "Machine Learning",
  "Database Design",
  "RESTful APIs",
  "Pandas",
  "Scikit-learn",
  "Firebase",
  "OpenCV",
  "OOP",
  "Data Structures",
  "Content-Based Filtering",
  "Collaborative Filtering",
  "Plotly",
  "Tkinter",
];

const fashionImages = [
  "Fashion1.jpg",
  "Fashion2.jpg",
  "Fashion3.jpg",
  "Fashion4.jpg",
  "Fashion5.jpg",
  "Fashion6.jpg",
  "Fashion7.jpg",
];

const decorImages = [
  "cool1.jpg",
  "cool2.jpg",
  "cool3.jpg",
  "cool4.jpg",
  "cool5.jpg",
  "cool6.jpg",
  "cool7.jpg",
  "cool8.jpg",
];

const PhotoGrid = ({ images, label, onOpen }) => (
  <ul className="my-12 flex flex-wrap justify-center gap-4 md:gap-6">
    {images.map((image, index) => {
      const src = `/images/${image}`;
      const alt = `${label} photo ${index + 1}`;
      return (
        <li key={image} className={photoTileClass}>
          <button
            type="button"
            aria-label={`Enlarge ${alt}`}
            onClick={() => onOpen({ src, alt })}
            className={photoButtonClass}
          >
            <img
              src={src}
              alt=""
              width="474"
              height="632"
              loading="lazy"
              decoding="async"
              className="block aspect-3/4 h-auto w-full object-cover"
            />
          </button>
        </li>
      );
    })}
  </ul>
);

const About = () => {
  const [activeImage, setActiveImage] = useState(null);
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (activeImage && !dialog.open) dialog.showModal();
    else if (!activeImage && dialog.open) dialog.close();
  }, [activeImage]);

  const closeImage = () => setActiveImage(null);

  return (
    <section
      id="about"
      className="h-screen overflow-y-auto overflow-x-hidden relative bg-space/60 [scrollbar-width:thin] [scrollbar-color:var(--color-line)_var(--color-surface-deep)] [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:bg-surface-deep [&::-webkit-scrollbar-thumb]:bg-line [&::-webkit-scrollbar-thumb]:rounded-md"
    >
      <div className="max-w-[1200px] mx-auto relative z-1 px-5">
        <h2 className="text-[3rem] font-bold text-gold mb-8 text-center pt-20 max-md:text-[2.5rem]">
          About Me
        </h2>

        <div className="grid grid-cols-1 gap-12 md:grid-cols-2">
          <div id="story" className="scroll-mt-8">
            <p className={paragraphClass}>
              I'm a passionate developer with skills in a variety of
              technologies. I enjoy getting lost in learning and applying my
              skills to the fullest extent I can!
            </p>
            <p className={paragraphClass}>
              My journey in technology began with a curiosity about how things
              work, which quickly evolved into a passion for creating and
              innovating. I've developed expertise in various programming
              languages and technologies, always striving to expand my knowledge
              and skills.
            </p>
            <p className={paragraphClass}>
              When I'm not coding, I enjoy exploring modern fashion trends and
              finding creative ways to express myself. I believe that creativity
              and technical skill go hand in hand, and I bring both to every
              project I work on.
            </p>
          </div>

          <div
            id="skills"
            className={`${panelClass} border-line p-8 min-h-[300px] scroll-mt-8`}
          >
            <h3 className="text-[1.8rem] font-bold text-gold mb-6">
              My Skills
            </h3>
            <ul className="grid grid-cols-3 gap-3 max-md:grid-cols-2">
              {skills.map((skill) => (
                <li
                  key={skill}
                  className="flex min-h-[45px] items-center justify-center rounded-[5px] border border-line bg-surface px-3 py-2 text-center text-[0.9rem] text-ink"
                >
                  {skill}
                </li>
              ))}
            </ul>
          </div>

          <div
            id="education"
            className={`${panelClass} border-gold/30 p-10 mt-8 scroll-mt-8 max-md:p-8`}
          >
            <h3 className="text-[1.6rem] font-bold text-gold mb-[0.8rem]">
              Education
            </h3>
            <p className="text-[1.1rem] font-bold text-ink my-2">
              Georgia State University
            </p>
            <p className="text-base text-ink my-[0.3rem]">
              Bachelor of Science in Data Science
            </p>
            <p className="text-[0.95rem] text-muted mt-4">
              Graduated: Fall 2025
            </p>
          </div>
        </div>

        <div className={dividerClass} />

        <div className="text-center mb-8">
          <p className={introClass}>
            I'm particularly drawn to urban streetwear and minimalist
            aesthetics, finding inspiration in the fusion of comfort and bold
            expression.
          </p>
        </div>

        <PhotoGrid
          images={fashionImages}
          label="Fashion"
          onOpen={setActiveImage}
        />

        <div className={dividerClass} />

        <div className="text-center mb-8">
          <p className={introClass}>
            Beyond fashion, I enjoy discovering unique home decor pieces and
            functional appliances that blend artistry with practicality. These
            items represent the aesthetic style I'm drawn to.
          </p>
        </div>

        <PhotoGrid
          images={decorImages}
          label="Home decor"
          onOpen={setActiveImage}
        />
      </div>

      <dialog
        ref={dialogRef}
        aria-label={activeImage?.alt}
        onClose={closeImage}
        onClick={closeImage}
        className="m-auto max-w-[min(90vw,800px)] overflow-hidden rounded-[10px] border border-line bg-panel p-0 cursor-zoom-out backdrop:bg-space/85 transition-[opacity,scale,display,overlay] transition-discrete duration-300 ease-out-quart starting:open:scale-[0.98] starting:open:opacity-0 motion-reduce:transition-none"
      >
        {activeImage && (
          <img
            src={activeImage.src}
            alt={activeImage.alt}
            className="block h-auto max-h-[85vh] w-auto max-w-full object-contain"
          />
        )}
      </dialog>
    </section>
  );
};

export default About;
