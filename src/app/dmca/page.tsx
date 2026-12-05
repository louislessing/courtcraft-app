/**
 * CourtCraft Advocate™ — DMCA / IP Infringement Notice
 * © 2024–2026 CourtCraft Advocate Ltd. All rights reserved.
 * Proprietary and confidential. Unauthorised reproduction prohibited.
 */

import React from 'react';
import Link from 'next/link';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import BackButton from '@/components/ui/BackButton';

export const metadata = {
  title: 'DMCA & IP Infringement Notice | CourtCraft Advocate',
  description:
    'Report copyright infringement, trade mark violations, or intellectual property abuse to CourtCraft Advocate. DMCA takedown procedure and counter-notice process.',
  robots: { index: true, follow: true },
};

export default function DmcaPage() {
  return (
    <div className="min-h-screen flex flex-col bg-white">
      <Header />
      <main className="flex-1 py-16 sm:py-24 px-4 sm:px-6">
        <div className="max-w-3xl mx-auto">
          <div className="mb-6">
            <BackButton />
          </div>

          {/* Page Header */}
          <div className="mb-10 sm:mb-14">
            <p className="text-xs font-display font-700 text-gold-600 tracking-widest uppercase mb-3">Legal</p>
            <h1 className="text-3xl sm:text-4xl font-display font-900 tracking-tight mb-4 text-navy-900">
              DMCA &amp; IP Infringement Notice
            </h1>
            <p className="text-sm text-navy-500">Last updated: 30 April 2026</p>
          </div>

          {/* IP Ownership Banner */}
          <div className="mb-10 bg-navy-900 rounded-xl p-6">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-gold-500/20 border border-gold-500/40 flex items-center justify-center flex-shrink-0 mt-0.5">
                <svg className="w-5 h-5 text-gold-400" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.955 11.955 0 01.75 12c0 6.627 5.373 12 12 12s12-5.373 12-12c0-2.929-1.046-5.61-2.77-7.68L12 2.714z" />
                </svg>
              </div>
              <div>
                <p className="text-sm font-700 text-gold-400 mb-1">Intellectual Property Ownership</p>
                <p className="text-xs text-white/70 leading-relaxed">
                  All content, software, branding, AI systems, templates, and trade marks on this platform are the
                  exclusive intellectual property of <strong className="text-white">CourtCraftAdvocate Ltd.</strong>{' '}
                  trading as <strong className="text-white">CourtCraft Advocate Ltd</strong>. Protected under the
                  Copyright, Designs and Patents Act 1988, the Trade Marks Act 1994, and the Digital Millennium
                  Copyright Act (17 U.S.C. § 512).
                </p>
              </div>
            </div>
          </div>

          <div className="prose prose-sm sm:prose-base max-w-none space-y-10 leading-relaxed text-navy-700">

            {/* 1 */}
            <section>
              <h2 className="text-lg sm:text-xl font-display font-800 text-navy-900 mb-3">
                1. Our Intellectual Property
              </h2>
              <p>
                CourtCraft Advocate Ltd owns and asserts copyright, trade mark, and other intellectual property rights
                in the following:
              </p>
              <ul className="list-disc pl-5 mt-3 space-y-2">
                <li>
                  The CourtCraft Advocate™ platform, including all source code, software architecture, and
                  algorithms.
                </li>
                <li>
                  All written content, legal templates, document frameworks, and guidance materials published on the
                  platform.
                </li>
                <li>
                  All AI system prompts, model configurations, and proprietary legal reasoning methodologies.
                </li>
                <li>
                  The trade marks "CourtCraft Advocate™" and "Prepare. Represent. Prevail.™" and all associated
                  logos, branding, and trade dress.
                </li>
                <li>All court report templates, skeleton argument frameworks, and document builder outputs.</li>
                <li>All marketing copy, website content, and educational materials.</li>
              </ul>
            </section>

            {/* 2 */}
            <section>
              <h2 className="text-lg sm:text-xl font-display font-800 text-navy-900 mb-3">
                2. Reporting Copyright Infringement (DMCA Takedown Notice)
              </h2>
              <p>
                If you believe that content on the CourtCraft Advocate platform infringes your copyright, you may
                submit a DMCA takedown notice to our designated Copyright Agent. Your notice must include all of the
                following:
              </p>
              <div className="mt-4 space-y-3">
                {[
                  {
                    num: '1',
                    title: 'Identification of the copyrighted work',
                    desc: 'A description of the copyrighted work you claim has been infringed, or a representative list if multiple works are involved.',
                  },
                  {
                    num: '2',
                    title: 'Identification of the infringing material',
                    desc: 'A description of the material you claim is infringing and its location on our platform (URL or sufficient detail to locate it).',
                  },
                  {
                    num: '3',
                    title: 'Your contact information',
                    desc: 'Your name, address, telephone number, and email address.',
                  },
                  {
                    num: '4',
                    title: 'Good faith statement',
                    desc: 'A statement that you have a good faith belief that the use of the material is not authorised by the copyright owner, its agent, or the law.',
                  },
                  {
                    num: '5',
                    title: 'Accuracy statement',
                    desc: 'A statement, made under penalty of perjury, that the information in your notice is accurate and that you are the copyright owner or authorised to act on the copyright owner\'s behalf.',
                  },
                  {
                    num: '6',
                    title: 'Signature',
                    desc: 'Your physical or electronic signature.',
                  },
                ]?.map((item) => (
                  <div key={item?.num} className="flex gap-3 bg-gray-50 border border-gray-200 rounded-lg p-4">
                    <div className="w-6 h-6 rounded-full bg-gold-100 border border-gold-300 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <span className="text-xs font-700 text-gold-700">{item?.num}</span>
                    </div>
                    <div>
                      <p className="text-sm font-700 text-navy-900 mb-1">{item?.title}</p>
                      <p className="text-xs text-navy-600">{item?.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-5 bg-gold-50 border border-gold-200 rounded-xl p-4">
                <p className="text-sm font-700 text-gold-700 mb-1">Send DMCA Notices To:</p>
                <p className="text-sm text-navy-700">
                  Copyright Agent — CourtCraft Advocate Ltd
                  <br />
                  Email:{' '}
                  <a href="mailto:dmca@courtcraftadvocate.com" className="text-gold-600 hover:text-gold-700 underline font-700">
                    dmca@courtcraftadvocate.com
                  </a>
                  <br />
                  Website:{' '}
                  <a href="https://courtcraftadvocate.com" className="text-gold-600 hover:text-gold-700 underline">
                    courtcraftadvocate.com
                  </a>
                </p>
                <p className="text-xs text-navy-500 mt-2">
                  Please note: This contact is for copyright infringement notices only. For general support, please
                  email{' '}
                  <a href="mailto:support@courtcraftadvocate.com" className="text-gold-600 hover:text-gold-700 underline">
                    support@courtcraftadvocate.com
                  </a>
                  .
                </p>
              </div>
            </section>

            {/* 3 */}
            <section>
              <h2 className="text-lg sm:text-xl font-display font-800 text-navy-900 mb-3">
                3. Counter-Notice Procedure
              </h2>
              <p>
                If you believe that material was removed from our platform in error, you may submit a counter-notice.
                Your counter-notice must include:
              </p>
              <ul className="list-disc pl-5 mt-3 space-y-2">
                <li>Your physical or electronic signature.</li>
                <li>Identification of the material that was removed and its location before removal.</li>
                <li>
                  A statement under penalty of perjury that you have a good faith belief that the material was removed
                  as a result of mistake or misidentification.
                </li>
                <li>Your name, address, telephone number, and email address.</li>
                <li>
                  A statement that you consent to the jurisdiction of the courts of England and Wales (or, if outside
                  the UK, the federal district court for your district in the United States).
                </li>
              </ul>
              <p className="mt-3">
                Send counter-notices to{' '}
                <a href="mailto:dmca@courtcraftadvocate.com" className="text-gold-600 hover:text-gold-700 underline">
                  dmca@courtcraftadvocate.com
                </a>
                . Upon receipt of a valid counter-notice, we will forward it to the original complainant and may
                restore the material within 10–14 business days unless the complainant files a court action.
              </p>
            </section>

            {/* 4 */}
            <section>
              <h2 className="text-lg sm:text-xl font-display font-800 text-navy-900 mb-3">
                4. Reporting Trade Mark Infringement
              </h2>
              <p>
                If you believe that content on our platform infringes your trade mark rights, please contact us at{' '}
                <a href="mailto:ip@courtcraftadvocate.com" className="text-gold-600 hover:text-gold-700 underline">
                  ip@courtcraftadvocate.com
                </a>{' '}
                with the following information:
              </p>
              <ul className="list-disc pl-5 mt-3 space-y-2">
                <li>Your trade mark registration number and jurisdiction.</li>
                <li>A description of the allegedly infringing use and its location on our platform.</li>
                <li>Your contact information.</li>
                <li>A statement of your good faith belief that the use is infringing.</li>
              </ul>
            </section>

            {/* 5 */}
            <section>
              <h2 className="text-lg sm:text-xl font-display font-800 text-navy-900 mb-3">
                5. Reporting Infringement of CourtCraft IP
              </h2>
              <p>
                If you have discovered unauthorised use of CourtCraft Advocate's intellectual property — including
                copying of our templates, branding, software, or AI outputs — please report it to us at{' '}
                <a href="mailto:ip@courtcraftadvocate.com" className="text-gold-600 hover:text-gold-700 underline">
                  ip@courtcraftadvocate.com
                </a>
                . We take all IP infringement reports seriously and will investigate promptly.
              </p>
            </section>

            {/* 6 */}
            <section>
              <h2 className="text-lg sm:text-xl font-display font-800 text-navy-900 mb-3">
                6. Repeat Infringer Policy
              </h2>
              <p>
                In accordance with the Digital Millennium Copyright Act and our Terms of Service, we maintain a policy
                of terminating the accounts of users who are repeat infringers of intellectual property rights. We
                reserve the right to terminate any user's access to the Service at our sole discretion if we determine
                that the user is a repeat infringer.
              </p>
            </section>

            {/* 7 */}
            <section>
              <h2 className="text-lg sm:text-xl font-display font-800 text-navy-900 mb-3">
                7. Misrepresentation Warning
              </h2>
              <p>
                Under 17 U.S.C. § 512(f), any person who knowingly materially misrepresents that material is
                infringing, or that material was removed by mistake, may be liable for damages, including costs and
                attorneys' fees. Under UK law, making a false statement in a DMCA notice may also constitute a
                criminal offence.
              </p>
            </section>

          </div>

          {/* Contact Cards */}
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-gray-50 border border-gray-200 rounded-xl p-5">
              <p className="text-xs font-700 text-gold-600 tracking-widest uppercase mb-2">DMCA / Copyright</p>
              <a
                href="mailto:dmca@courtcraftadvocate.com"
                className="text-sm font-700 text-navy-900 hover:text-gold-600 transition-colors"
              >
                dmca@courtcraftadvocate.com
              </a>
              <p className="text-xs text-navy-500 mt-1">Copyright takedown notices</p>
            </div>
            <div className="bg-gray-50 border border-gray-200 rounded-xl p-5">
              <p className="text-xs font-700 text-gold-600 tracking-widest uppercase mb-2">IP / Trade Marks</p>
              <a
                href="mailto:ip@courtcraftadvocate.com"
                className="text-sm font-700 text-navy-900 hover:text-gold-600 transition-colors"
              >
                ip@courtcraftadvocate.com
              </a>
              <p className="text-xs text-navy-500 mt-1">Trade mark &amp; IP infringement</p>
            </div>
          </div>

          {/* Back link */}
          <div className="mt-12 pt-8 border-t border-gray-200 flex flex-wrap gap-6">
            <Link href="/homepage" className="text-sm text-gold-600 hover:text-gold-700 transition-colors">
              ← Back to Home
            </Link>
            <Link href="/terms" className="text-sm text-gold-600 hover:text-gold-700 transition-colors">
              Terms of Service →
            </Link>
            <Link href="/privacy" className="text-sm text-gold-600 hover:text-gold-700 transition-colors">
              Privacy Policy →
            </Link>
          </div>

          {/* Copyright */}
          <div className="mt-8 pt-6 border-t border-gray-100">
            <p className="text-xs text-navy-400 leading-relaxed text-center">
              © 2024–2026 CourtCraft Advocate™ Ltd. All rights reserved.
              <br />
              Owner: CourtCraftAdvocate Ltd. All intellectual property rights reserved worldwide.
            </p>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
