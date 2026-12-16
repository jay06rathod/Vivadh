import { useState, useEffect } from 'react';

const GlobalLoader = ({ isLoading, children }) => {
  const [showLoader, setShowLoader] = useState(false);

  useEffect(() => {
    const delay = isLoading ? 250 : 0;
    const timer = setTimeout(() => setShowLoader(isLoading), delay);
    return () => clearTimeout(timer);
  }, [isLoading]);

  const visible = isLoading && showLoader;

  return (
    <>
      {visible && (
        <div className="fixed inset-0 z-[9999] bg-[#0a0a0a] flex items-center justify-center">
          <div className="preloader">
            <div className="crack crack1"></div>
            <div className="crack crack2"></div>
            <div className="crack crack3"></div>
            <div className="crack crack4"></div>
            <div className="crack crack5"></div>
          </div>
        </div>
      )}
      <div style={{ opacity: visible ? 0 : 1, transition: 'opacity 0.2s' }}>
        {children}
      </div>
    </>
  );
};

export default GlobalLoader;