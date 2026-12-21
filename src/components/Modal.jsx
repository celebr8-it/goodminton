import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import { EASE_DRAWER, EASE_OUT } from '../lib/motion';

const SIZES = { sm: '420px', md: '540px', lg: '720px', xl: '960px' };

const useIsSheet = () => {
    const [sheet, setSheet] = React.useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches);
    useEffect(() => {
        const mq = window.matchMedia('(max-width: 639px)');
        const onChange = () => setSheet(mq.matches);
        mq.addEventListener('change', onChange);
        return () => mq.removeEventListener('change', onChange);
    }, []);
    return sheet;
};

/**
 * Dialog. On phones it rises as a bottom sheet; on larger screens it is a
 * centred sheet of paper. Escape and backdrop close it; focus moves inside.
 */
const Modal = ({
    isOpen = false,
    onClose,
    title,
    description,
    children,
    size = 'md',
    showCloseButton = true,
    closeOnBackdropClick = true,
}) => {
    const reduce = useReducedMotion();
    const isSheet = useIsSheet();
    const titleId = useId();
    const panelRef = useRef(null);
    const onCloseRef = useRef(onClose);
    useEffect(() => {
        onCloseRef.current = onClose;
    }, [onClose]);

    useEffect(() => {
        if (!isOpen) return undefined;
        const previouslyFocused = document.activeElement;
        const onKey = (e) => {
            if (e.key === 'Escape') onCloseRef.current?.();
        };
        document.addEventListener('keydown', onKey);
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        // Focus the first field if there is one, otherwise the panel
        requestAnimationFrame(() => {
            const panel = panelRef.current;
            if (!panel || panel.contains(document.activeElement)) return;
            const field = panel.querySelector('input:not([type=hidden]), select, textarea');
            (field || panel).focus({ preventScroll: true });
        });
        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.style.overflow = prevOverflow;
            previouslyFocused?.focus?.({ preventScroll: true });
        };
    }, [isOpen]);

    const panelMotion = reduce
        ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
        : isSheet
            ? {
                initial: { y: '100%' },
                animate: { y: 0, transition: { duration: 0.42, ease: EASE_DRAWER } },
                exit: { y: '100%', transition: { duration: 0.26, ease: EASE_DRAWER } },
            }
            : {
                initial: { opacity: 0, y: 12, scale: 0.97 },
                animate: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.3, ease: EASE_OUT } },
                exit: { opacity: 0, y: 6, scale: 0.98, transition: { duration: 0.18, ease: EASE_OUT } },
            };

    return createPortal(
        <AnimatePresence>
            {isOpen && (
                <>
                    <motion.div
                        key="backdrop"
                        className="modal-backdrop"
                        onClick={closeOnBackdropClick ? onClose : undefined}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1, transition: { duration: 0.24, ease: EASE_OUT } }}
                        exit={{ opacity: 0, transition: { duration: 0.2 } }}
                    />
                    <div className="modal-container" key="container">
                        <motion.div
                            ref={panelRef}
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby={title ? titleId : undefined}
                            tabIndex={-1}
                            className="modal-content card"
                            style={{ maxWidth: SIZES[size] || SIZES.md, outline: 'none' }}
                            onClick={(e) => e.stopPropagation()}
                            {...panelMotion}
                        >
                            <div className="modal-grip" aria-hidden="true" />
                            {(title || showCloseButton) && (
                                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', marginBottom: '18px' }}>
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        {title && (
                                            <h2 id={titleId} style={{ fontFamily: 'var(--font-display)', fontSize: '25px', fontWeight: 560, lineHeight: 1.15, letterSpacing: '-0.015em' }}>
                                                {title}
                                            </h2>
                                        )}
                                        {description && (
                                            <p style={{ fontSize: '14px', color: 'var(--ink-2)', marginTop: '4px', lineHeight: 1.5 }}>{description}</p>
                                        )}
                                    </div>
                                    {showCloseButton && (
                                        <button type="button" onClick={onClose} aria-label="Close" className="icon-btn icon-btn-ghost" style={{ marginTop: '-6px', marginRight: '-8px' }}>
                                            <X size={20} />
                                        </button>
                                    )}
                                </div>
                            )}
                            {children}
                        </motion.div>
                    </div>
                </>
            )}
        </AnimatePresence>,
        document.body
    );
};

/** Action row at the bottom of a modal. */
export const ModalFooter = ({ children, align = 'right' }) => (
    <div
        style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '10px',
            justifyContent: align === 'right' ? 'flex-end' : align === 'left' ? 'flex-start' : 'space-between',
            paddingTop: '18px',
            borderTop: '1px solid var(--rule)',
            marginTop: '22px',
        }}
    >
        {children}
    </div>
);

export const ModalBody = ({ children }) => <div>{children}</div>;

export default Modal;
