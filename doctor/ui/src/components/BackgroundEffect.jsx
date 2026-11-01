import React from 'react';
import './BackgroundEffect.css';

/**
 * BackgroundEffect Component
 *
 * Dedicated, non-intrusive 3D neomorphic background layer matching
 * the SwasthSetu Patient & Lab Module aesthetic.
 * Fixed behind application content (pointer-events: none, z-index: 0).
 */
export function BackgroundEffect() {
  return (
    <div className="neo-background-viewport" aria-hidden="true">
      {/* Base Canvas Gradient */}
      <div className="neo-bg-base-canvas" />

      {/* Central Luminous Radial Glow */}
      <div className="neo-bg-center-glow" />

      {/* Top-Left Curved Concentric Circular Arcs */}
      <div className="neo-bg-arc-tl-outer">
        <div className="neo-bg-arc-tl-inner" />
      </div>

      {/* Right Edge Floating Raised Neomorphic Disc */}
      <div className="neo-bg-disc-right" />

      {/* Bottom-Left Curved Concentric Circular Arcs */}
      <div className="neo-bg-arc-bl-outer">
        <div className="neo-bg-arc-bl-inner" />
      </div>

      {/* Bottom-Right Rounded Corner Wave / Surface */}
      <div className="neo-bg-wave-br-outer">
        <div className="neo-bg-wave-br-inner" />
      </div>

      {/* Top-Right Soft Neomorphic Accent Orb */}
      <div className="neo-bg-orb-tr" />
    </div>
  );
}

export default BackgroundEffect;
