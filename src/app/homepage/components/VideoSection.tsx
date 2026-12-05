'use client';

import React from 'react';

export default function VideoSection() {
  return (
    <section className="py-16 sm:py-20 bg-white">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section heading */}
        <div className="text-center mb-10">
          <h2 className="text-2xl sm:text-3xl font-bold text-navy-900 mb-3">
            See CourtCraft Advocate in Action
          </h2>
          <p className="text-navy-700/60 text-base max-w-xl mx-auto">
            Watch how CourtCraft Advocate helps you prepare, represent, and prevail in family court.
          </p>
        </div>

        {/* Video embed — expanded to 800px max */}
        <div className="flex justify-center">
          <div className="w-full overflow-hidden rounded-2xl shadow-2xl border border-gray-100" style={{ maxWidth: '800px' }}>
            <div className="relative w-full" style={{ paddingBottom: '56.25%' }}>
              <iframe
                className="absolute inset-0 w-full h-full"
                src="https://www.youtube.com/embed/xDyvGU3FT8w?rel=0&modestbranding=1"
                title="CourtCraft Advocate — Introduction"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                loading="lazy"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
