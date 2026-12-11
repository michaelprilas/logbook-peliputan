import React, { forwardRef } from 'react';
import { Glass } from 'glisse';

/**
 * A card made of Liquid Glass (glisse `Glass`, frosted "regular" variant).
 * When it has an onClick it also behaves as a button for keyboard users.
 */
const GlassCard = forwardRef(function GlassCard(
  { onClick, onKeyDown, role, tabIndex, variant = 'regular', ...props },
  ref
) {
  const clickable = typeof onClick === 'function';
  return (
    <Glass
      ref={ref}
      variant={variant}
      onClick={onClick}
      role={role ?? (clickable ? 'button' : undefined)}
      tabIndex={tabIndex ?? (clickable ? 0 : undefined)}
      onKeyDown={
        onKeyDown ??
        (clickable
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick(e);
              }
            }
          : undefined)
      }
      {...props}
    />
  );
});

export default GlassCard;
