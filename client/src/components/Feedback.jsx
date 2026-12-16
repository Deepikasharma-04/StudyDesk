import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';

const F = createContext();
export const useFeedback = () => useContext(F);

function Toast({ text, type }) {
  const r = useRef();
  useEffect(() => { gsap.fromTo(r.current, { x: 60, opacity: 0 }, { x: 0, opacity: 1, duration: 0.35, ease: 'power3.out' }); }, []);
  return <div ref={r} className={`toast-item ${type}`} role="status">{text}</div>;
}

/** Toasts + promise-based confirm dialog, both animated with GSAP. */
export function FeedbackProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [ask, setAsk] = useState(null);
  const box = useRef();
  const toast = useCallback((text, type = 'success') => {
    const id = Math.random();
    setToasts((t) => [...t, { id, text, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);
  const confirm = useCallback((text) => new Promise((res) => setAsk({ text, res })), []);
  useEffect(() => { if (ask) gsap.fromTo(box.current, { scale: 0.9, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.25, ease: 'back.out(1.6)' }); }, [ask]);
  const close = (v) => { ask.res(v); setAsk(null); };
  return (
    <F.Provider value={{ toast, confirm }}>
      {children}
      <div className="toast-stack">{toasts.map((t) => <Toast key={t.id} {...t} />)}</div>
      {ask && (
        <div className="modal-back" onClick={() => close(false)}>
          <div ref={box} className="card card-body" style={{ maxWidth: 380 }} onClick={(e) => e.stopPropagation()}>
            <p className="mb-3">{ask.text}</p>
            <div className="d-flex gap-2 justify-content-end">
              <button className="btn btn-outline-secondary btn-sm" onClick={() => close(false)}>Cancel</button>
              <button className="btn btn-danger btn-sm" onClick={() => close(true)}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </F.Provider>
  );
}
