import React from 'react';

/**
 * Empty state: icon, title, one line, optional action.
 * `action` may be a React node or { label, onClick }.
 */
export const EmptyState = ({ icon: Icon, title, description, action }) => {
    const actionNode =
        action && !React.isValidElement(action) && action.label ? (
            <button type="button" className="btn-secondary" onClick={action.onClick}>
                {action.label}
            </button>
        ) : (
            action
        );

    return (
        <div className="empty-state">
            {Icon && <Icon size={52} strokeWidth={1.6} className="empty-state-icon" aria-hidden="true" />}
            {title && <h3>{title}</h3>}
            {description && <p>{description}</p>}
            {actionNode && <div style={{ marginTop: '18px' }}>{actionNode}</div>}
        </div>
    );
};

export default EmptyState;
