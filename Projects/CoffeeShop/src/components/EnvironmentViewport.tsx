import React, { memo } from 'react';

export const EnvironmentViewport: React.FC = memo(() => {
  return (
    <div className="viewport" style={{ border: '1px solid #ccc', height: '100%', background: '#f9f9f9', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <p>Environment Rendering Canvas (Grid/Spatial View)</p>
    </div>
  );
});
