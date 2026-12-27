import React from 'react';
import { InteractiveVenueCard } from './InteractiveVenueCard';

export function ResourceCard({ resource, detailPrefix = '/resources', compareSelected, onToggleCompare }) {
  return (
    <InteractiveVenueCard
      resource={resource}
      detailPrefix={detailPrefix}
      compareSelected={compareSelected}
      onToggleCompare={onToggleCompare}
    />
  );
}
