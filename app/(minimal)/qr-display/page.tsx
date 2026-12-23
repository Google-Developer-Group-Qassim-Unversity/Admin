'use client';

import { useSearchParams } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import { Suspense } from 'react';
import { useTranslations } from 'next-intl';

import { GdgLogo } from '@/components/brand-mark';
import { Ribbon } from '@/components/ribbon';

/**
 * The projector screen: the attendance QR big enough to scan from the back of
 * the hall, with the words beside it (above it on a tall screen). The code is
 * always black on white, whatever the theme, because scanners need the contrast.
 */
function QRDisplayContent() {
  const t = useTranslations('attendance.qrDisplay');
  const tNav = useTranslations('nav');
  const searchParams = useSearchParams();
  const url = searchParams.get('url');
  const name = searchParams.get('name');

  if (!url) {
    return (
      <main className="flex min-h-svh flex-col items-center justify-center gap-3 p-8 text-center">
        <GdgLogo height={40} />
        <h1 className="mt-3 text-[26px] leading-tight font-extrabold">{t('missingTitle')}</h1>
        <p className="text-ink-2 max-w-md text-balance">{t('missingBody')}</p>
      </main>
    );
  }

  return (
    <main className="bg-card relative isolate grid min-h-svh content-center justify-items-center gap-6 overflow-hidden p-5 text-center landscape:grid-cols-[minmax(0,1fr)_auto] landscape:items-center landscape:justify-items-stretch landscape:gap-[clamp(28px,6vw,96px)] landscape:px-[clamp(20px,6vw,96px)] landscape:py-[clamp(20px,4vw,64px)] landscape:text-start">
      <Ribbon
        box={[880, 420]}
        stroke={34}
        d="M 1300 380 C 1000 200, 860 200, 760 240 S 600 326, 480 310 C 330 292, 340 150, 440 160 C 560 172, 500 350, 330 350 C 180 350, 120 250, -900 420"
        className="absolute start-0 -bottom-[7%] -z-10 hidden h-[44%] w-[66%] overflow-visible landscape:block"
      />
      <section className="flex min-w-0 flex-col landscape:self-start">
        <div className="flex items-center gap-3.5 text-[clamp(18px,1.7vw,28px)] font-extrabold portrait:justify-center">
          <GdgLogo height={35} priority />
          {tNav('brand')}
        </div>
        {name ? (
          <p className="mt-5 line-clamp-2 text-[clamp(18px,2vw,34px)] leading-snug font-bold landscape:mt-[clamp(20px,6vh,72px)]">
            <bdi>{name}</bdi>
          </p>
        ) : null}
        <h1 className="mt-3 text-[clamp(30px,4.4vw,72px)] leading-tight font-extrabold text-balance">{t('title')}</h1>
        <p className="text-ink-2 mt-3 text-[clamp(17px,2vw,34px)] leading-normal text-balance">{t('hint')}</p>
      </section>
      <div className="w-[min(86vw,58vh)] overflow-hidden rounded-4xl bg-white p-1 shadow-[var(--e3)] landscape:w-[min(80vh,46vw)] landscape:rounded-[36px] landscape:p-2 dark:shadow-none">
        <QRCodeSVG
          value={url}
          size={560}
          level="H"
          marginSize={4}
          className="block h-auto w-full"
          imageSettings={{ src: '/gdg.ico', height: 96, width: 96, excavate: true }}
        />
      </div>
    </main>
  );
}

export default function QRDisplayPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-svh items-center justify-center">
          <GdgLogo height={44} />
        </main>
      }
    >
      <QRDisplayContent />
    </Suspense>
  );
}
