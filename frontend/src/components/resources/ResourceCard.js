import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Building2, Users } from 'lucide-react';
import { StatusBadge } from '../common/StatusBadge';
import { resolveAssetUrl } from '../../services/api';

export function ResourceCard({ resource, detailPrefix = '/resources' }) {
  return (
    <div className="ss-card-hover group flex h-full flex-col overflow-hidden">
      <div className="relative h-48 overflow-hidden bg-snow-frost">
        <img
          src={resolveAssetUrl(resource.imageUrl)}
          alt={resource.name}
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-cobalt-deep/70 via-cobalt-deep/10 to-transparent" />
        <div className="absolute left-3.5 top-3.5 flex items-center gap-1.5">
          <StatusBadge value={resource.status} className="bg-white/90" />
        </div>
        <div className="absolute bottom-3 left-3.5 right-3.5 flex items-center justify-between text-xs font-bold text-white">
          <span className="rounded-xl border border-white/30 bg-white/15 px-2.5 py-1 backdrop-blur-md">
            {resource.categoryName}
          </span>
          <span className="font-mono text-[11px] text-radium">{resource.code}</span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-base font-extrabold text-cobalt-ink transition-colors group-hover:text-cobalt">
          {resource.name}
        </h3>
        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-500">
          <span className="inline-flex items-center gap-1">
            <Building2 className="h-3.5 w-3.5 text-cobalt" />
            {resource.building}
          </span>
          <span className="inline-flex items-center gap-1">
            <Users className="h-3.5 w-3.5 text-radium-deep" />
            {resource.capacity} {resource.bookingMode === 'SHARED_CAPACITY' ? 'seats' : 'cap'}
          </span>
        </div>
        <p className="mt-2.5 line-clamp-2 flex-1 text-sm text-slate-600">
          {resource.description}
        </p>

        <div className="mt-4 flex items-center justify-between border-t border-cobalt/10 pt-4">
          <span className="text-[11px] font-bold uppercase tracking-wider text-cobalt-deep/50">
            {resource.bookingMode === 'SHARED_CAPACITY' ? 'Seat-based' : 'Exclusive'}
          </span>
          <Link
            to={`${detailPrefix}/${resource.id}`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-cobalt-ice/70 px-3 py-1.5 text-xs font-extrabold text-cobalt transition-all group-hover:bg-cobalt group-hover:text-white"
          >
            Explore
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
