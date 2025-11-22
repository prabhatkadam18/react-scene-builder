import React from 'react';
import { SceneBuilder } from './components/SceneBuilder';

function App() {
  return (
    // This wrapper simulates your main application layout
    <div className="w-full h-screen bg-neutral-950">
        <SceneBuilder className="w-full h-full" />
    </div>
  );
}

export default App;