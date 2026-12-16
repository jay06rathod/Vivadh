import React from 'react';

const HamBurger = ({ isOpen, onClick }) => {
  return (
    <button 
      onClick={onClick} 
      className={`menu-toggle ${isOpen ? "is-open" : ""}`}
      aria-label="Toggle menu"
    >
      <div id="bar1" className="menu-bars"></div>
      <div id="bar2" className="menu-bars"></div>
      <div id="bar3" className="menu-bars"></div>

      <style>{`
        .menu-toggle {
          position: relative;
          width: 18px;
          height: 18px;
          cursor: pointer;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 4px;
          transition-duration: .25s;
          border: none;
          background: transparent;
          padding: 0;
        }

        .menu-bars {
          width: 100%;
          height: 2px;
          background-color: #666;
          border-radius: 5px;
          transition: transform .25s ease, opacity .2s ease, background-color .2s ease;
        }

        .menu-toggle:hover .menu-bars {
          background-color: #aaa;
        }

        /* --- Active (Open) State --- */
        .menu-toggle.is-open .menu-bars {
          background-color: #f0ece4;
        }

        .menu-toggle.is-open #bar1 {
          transform: translateY(6px) rotate(45deg);
        }

        .menu-toggle.is-open #bar2 {
          opacity: 0;
        }

        .menu-toggle.is-open #bar3 {
          transform: translateY(-6px) rotate(-45deg);
        }
      `}</style>
    </button>
  );
};

export default HamBurger;