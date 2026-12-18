import '@testing-library/jest-dom';
import React from 'react';
import { vi } from 'vitest';

// Mock react-leaflet for JSDOM unit tests while exposing rendered props cleanly
vi.mock('react-leaflet', () => {
  return {
    MapContainer: ({ children }: { children: React.ReactNode }) =>
      React.createElement('div', { 'data-testid': 'leaflet-map' }, children),
    TileLayer: () => null,
    Polyline: ({ positions, children }: { positions: unknown; children?: React.ReactNode }) =>
      React.createElement(
        'div',
        { 'data-testid': 'map-polyline', 'data-positions': JSON.stringify(positions) },
        children
      ),
    CircleMarker: ({ center, children }: { center: unknown; children?: React.ReactNode }) =>
      React.createElement(
        'div',
        { 'data-testid': 'map-marker', 'data-center': JSON.stringify(center) },
        children
      ),
    Tooltip: ({ children }: { children?: React.ReactNode }) =>
      React.createElement('span', null, children),
    Popup: ({ children }: { children?: React.ReactNode }) =>
      React.createElement('div', null, children),
    useMap: () => ({
      setView: vi.fn(),
      fitBounds: vi.fn(),
    }),
  };
});
