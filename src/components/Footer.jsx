import React from "react";

const creditLinkClass =
  "underline underline-offset-2 hover:text-gold focus-visible:text-gold";

const SkyCreditText = () => (
  <>
    Sky imagery:{" "}
    <a
      className={creditLinkClass}
      href="https://svs.gsfc.nasa.gov/3895"
      target="_blank"
      rel="noopener noreferrer"
    >
      NASA/Goddard Space Flight Center Scientific Visualization Studio
    </a>
    . Constellation art: Johan Meuris, via{" "}
    <a
      className={creditLinkClass}
      href="https://github.com/Stellarium/stellarium/tree/master/skycultures/modern"
      target="_blank"
      rel="noopener noreferrer"
    >
      Stellarium
    </a>
    , gold-tinted, under the{" "}
    <a
      className={creditLinkClass}
      href="https://artlibre.org/licence/lal/en/"
      target="_blank"
      rel="noopener noreferrer"
    >
      Free Art License
    </a>
    . Constellation lines: d3-celestial by Olaf Frohn (BSD-3-Clause).
  </>
);

// The globe page has no footer, so it carries a compact sky credit of its own.
export const SkyCredit = () => (
  <p className="fixed bottom-3 inset-x-4 z-20 text-center text-[0.75rem] leading-snug text-faint">
    Sky:{' '}
    <a className={creditLinkClass} href="https://svs.gsfc.nasa.gov/3895" target="_blank" rel="noopener noreferrer">
      NASA/GSFC SVS
    </a>
    {' · '}Art: Johan Meuris via{' '}
    <a
      className={creditLinkClass}
      href="https://github.com/Stellarium/stellarium/tree/master/skycultures/modern"
      target="_blank"
      rel="noopener noreferrer"
    >
      Stellarium
    </a>{' '}
    (
    <a className={creditLinkClass} href="https://artlibre.org/licence/lal/en/" target="_blank" rel="noopener noreferrer">
      Free Art License
    </a>
    ){' · '}Lines: d3-celestial
  </p>
);

const Footer = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="py-8 text-center relative z-1 bg-[#080808]/50">
      <div className="max-w-[1200px] mx-auto px-4">
        <p className="text-[1rem] text-muted">
          &copy; {currentYear} Angel Nivar. All Rights Reserved.
        </p>
        <p className="mt-2 text-[0.8rem] text-faint">
          <SkyCreditText />
        </p>
      </div>
    </footer>
  );
};

export default Footer;
