import React from 'react';
import Shuttle from './ui/Shuttle';

/** Loading state: a shuttle rallying back and forth over the net. */
export const LoadingSpinner = ({ label = 'Loading…' }) => (
    <div className="rally-loader" role="status" aria-live="polite">
        <div className="rally-court" aria-hidden="true">
            <span className="rally-net" />
            <span className="rally-flight">
                <Shuttle size={26} />
            </span>
        </div>
        <span className="hand">{label}</span>
    </div>
);

export default LoadingSpinner;
