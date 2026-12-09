import React, { type ReactNode, useEffect, useState } from 'react';
import Link from '@docusaurus/Link';
import EnglishLink from '../../components/EnglishLink';
import Head from '@docusaurus/Head';
import { localizeSchema } from '../../lib/seo';
import { usePageLocale } from '../../lib/use-page-locale';
import styles from './customer-stories.module.css';
import FooterTheme from '../../theme/Footer';
import CustomNavbar from '../../components/CustomNavbar';
import Breadcrumbs from '../../components/Breadcrumbs';
import { LINKS } from '../../links';
import { Car, Receipt, Route, Star } from 'lucide-react';
import Translate, { translate } from '@docusaurus/Translate';

const HERO_BACKGROUND = '/img/nextmove-road-usage.webp';
const NEXTPASS_MILES_URL = 'https://www.nextmovebycintra.com/nextpass-miles/';

const STATS = [
  {
    number: '3',
    label: translate({
      id: 'customerStories.nextmove.stats.vehicles.label',
      message: 'Vehicles enrolled',
    }),
  },
  {
    number: '3',
    label: translate({
      id: 'customerStories.nextmove.stats.manufacturers.label',
      message: 'Manufacturers on one connection',
    }),
  },
  {
    number: '31',
    label: translate({
      id: 'customerStories.nextmove.stats.days.label',
      message: 'Days of live driving',
    }),
  },
  {
    number: '13',
    label: translate({
      id: 'customerStories.nextmove.stats.modelYears.label',
      message: 'Model years between oldest and newest car',
    }),
  },
];

const AT_A_GLANCE = [
  {
    term: translate({
      id: 'customerStories.nextmove.glance.partner.term',
      message: 'Partner',
    }),
    value: 'NextMove by Cintra',
  },
  {
    term: translate({
      id: 'customerStories.nextmove.glance.programOwner.term',
      message: 'Program owner',
    }),
    value: translate({
      id: 'customerStories.nextmove.glance.programOwner.value',
      message: 'Oregon Department of Transportation (ODOT)',
    }),
  },
  {
    term: translate({
      id: 'customerStories.nextmove.glance.useCase.term',
      message: 'Use case',
    }),
    value: translate({
      id: 'customerStories.nextmove.glance.useCase.value',
      message: 'Road usage charging (pay-per-mile)',
    }),
  },
  {
    term: translate({
      id: 'customerStories.nextmove.glance.pilotWindow.term',
      message: 'Pilot window',
    }),
    value: translate({
      id: 'customerStories.nextmove.glance.pilotWindow.value',
      message: 'October 1–31, 2026 (one month)',
    }),
  },
  {
    term: translate({
      id: 'customerStories.nextmove.glance.vehicles.term',
      message: 'Vehicles enrolled',
    }),
    value: translate({
      id: 'customerStories.nextmove.glance.vehicles.value',
      message: '3 (2023 Kia Telluride, 2023 Subaru Outback, 2010 Mini Cooper)',
    }),
  },
];

const STEPS = [
  {
    phase: '1',
    title: translate({
      id: 'customerStories.nextmove.steps.enroll.title',
      message: 'Enroll and consent',
    }),
    description: translate({
      id: 'customerStories.nextmove.steps.enroll.description',
      message:
        'Each participant connected their vehicle to DIMO and granted NextMove scoped access to the data the pilot needed. Permissions live with the vehicle owner, who can revoke them at any time.',
    }),
  },
  {
    phase: '2',
    title: translate({
      id: 'customerStories.nextmove.steps.capture.title',
      message: 'Capture verified trips',
    }),
    description: translate({
      id: 'customerStories.nextmove.steps.capture.description',
      message:
        "As participants drove, DIMO recorded trips and mileage and delivered them to NextMove through DIMO's APIs.",
    }),
  },
  {
    phase: '3',
    title: translate({
      id: 'customerStories.nextmove.steps.settle.title',
      message: 'Calculate and settle',
    }),
    description: translate({
      id: 'customerStories.nextmove.steps.settle.description',
      message:
        "NextMove's platform applied a per-mile charge to recorded miles and processed simulated payments. ODOT got an end-to-end view from odometer to transaction.",
    }),
  },
];

const RESULTS = [
  {
    icon: <Route size={28} />,
    title: translate({
      id: 'customerStories.nextmove.results.verifiedTrips.title',
      message: 'Verified trips',
    }),
    description: translate({
      id: 'customerStories.nextmove.results.verifiedTrips.description',
      message:
        'Trip-level mileage recorded from each car and delivered to NextMove with the owner’s permission.',
    }),
  },
  {
    icon: <Receipt size={28} />,
    title: translate({
      id: 'customerStories.nextmove.results.simulatedPayments.title',
      message: 'Simulated road usage payments',
    }),
    description: translate({
      id: 'customerStories.nextmove.results.simulatedPayments.description',
      message: 'Calculated and processed per mile driven.',
    }),
  },
  {
    icon: <Car size={28} />,
    title: translate({
      id: 'customerStories.nextmove.results.oneDataModel.title',
      message: 'One data model, three makes',
    }),
    description: translate({
      id: 'customerStories.nextmove.results.oneDataModel.description',
      message:
        'A 2023 Kia Telluride and a 2023 Subaru Outback ran through the same data model and consent flow as a 2010 Mini Cooper, three manufacturers and 13 model years apart.',
    }),
  },
];

const USE_CASES = [
  translate({
    id: 'customerStories.nextmove.useCases.rental',
    message:
      'Car rental companies can bill by the verified mile and settle disputes with trip-level records instead of manual odometer checks.',
  }),
  translate({
    id: 'customerStories.nextmove.useCases.fleets',
    message:
      'Fleets, DSPs and couriers can automate mileage reimbursement, tax reporting and road charges across mixed-age vehicles without a hardware rollout.',
  }),
  translate({
    id: 'customerStories.nextmove.useCases.lendersInsurers',
    message:
      'Lenders and car insurance providers can price and underwrite on verified mileage that the owner chooses to share.',
  }),
  translate({
    id: 'customerStories.nextmove.useCases.builders',
    message:
      'Any team building on DIMO gets one connection to many vehicles, owner-controlled permissions, verified data and built-in payments.',
  }),
];

function HeroSection() {
  const [scrollY, setScrollY] = useState(0);

  useEffect(() => {
    const handleScroll = () => setScrollY(window.scrollY);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <header className={styles.hero}>
      <div
        className={styles.heroBackground}
        style={{
          backgroundImage: `url(${HERO_BACKGROUND})`,
          transform: `translateY(${scrollY * 0.3}px)`,
        }}
      />
      <div className={`${styles.heroOverlay} ${styles.heroOverlayStrong}`} />

      <div className={styles.heroContent}>
        <span className={styles.storyBadge}>
          <Star size={16} />{' '}
          <Translate id="customerStories.nextmove.hero.customerStory">
            Customer Story
          </Translate>
        </span>

        <h1 className={styles.heroTitle}>
          <Translate
            id="customerStories.nextmove.hero.title"
            values={{
              span: (
                <span className={styles.heroTitleGradient}>
                  <Translate id="customerStories.nextmove.hero.titleHighlight">
                    verified by the car
                  </Translate>
                </span>
              ),
            }}
          >
            {'Paying by the mile, {span}'}
          </Translate>
        </h1>

        <p className={styles.heroSubtitle}>
          <Translate id="customerStories.nextmove.hero.subtitle">
            How Oregon DOT and NextMove by Cintra tested road usage charging on
            DIMO
          </Translate>
        </p>

        <p className={styles.heroDate}>
          <time dateTime="2026-12-03">
            <Translate id="customerStories.nextmove.hero.date">
              December 3, 2026
            </Translate>
          </time>
        </p>

        <div className={styles.heroButtons}>
          <Link className={styles.primaryBtn} to={LINKS.external.console}>
            <Translate id="customerStories.nextmove.hero.getDeveloperLicense">
              Get a Developer License
            </Translate>{' '}
            <span className={styles.arrow}>→</span>
          </Link>
          <EnglishLink className={styles.secondaryBtn} to="/docs">
            <Translate id="customerStories.nextmove.hero.readOurDocumentation">
              Read Our Documentation
            </Translate>{' '}
            <span className={styles.arrow}>→</span>
          </EnglishLink>
        </div>
      </div>
    </header>
  );
}

function OverviewSection() {
  return (
    <section className={styles.statsBanner}>
      <p className={styles.lede}>
        <Translate id="customerStories.nextmove.overview.lede">
          In October 2026, NextMove by Cintra ran a one-month road usage charge
          pilot for the Oregon Department of Transportation on DIMO. Three cars
          from three manufacturers recorded trips and NextMove processed
          simulated per-mile payments against them. Each owner chose what
          NextMove could see and could revoke it at any time.
        </Translate>
      </p>
      <div className={styles.statsGrid}>
        {STATS.map((stat, i) => (
          <div key={i} className={styles.statItem}>
            <div className={styles.statNumber}>{stat.number}</div>
            <div className={styles.statLabel}>{stat.label}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

function AtAGlanceSection() {
  return (
    <section className={styles.section}>
      <div className={styles.sectionHeader} style={{ marginBottom: '2.5rem' }}>
        <span className={styles.sectionEyebrow}>
          <Translate id="customerStories.nextmove.glance.eyebrow">
            At a Glance
          </Translate>
        </span>
      </div>
      <dl className={styles.glanceList}>
        {AT_A_GLANCE.map(row => (
          <div key={row.term} className={styles.glanceRow}>
            <dt>{row.term}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function ChallengeSection() {
  return (
    <section className={`${styles.section} ${styles.sectionAlt}`}>
      <div className={styles.sectionHeader}>
        <span className={styles.sectionEyebrow}>
          <Translate id="customerStories.nextmove.challenge.eyebrow">
            The Challenge
          </Translate>
        </span>
        <h2 className={styles.sectionTitle}>
          <Translate id="customerStories.nextmove.challenge.title">
            Funding roads when the gas tax stops working
          </Translate>
        </h2>
      </div>
      <div className={styles.prose}>
        <p>
          <Translate id="customerStories.nextmove.challenge.p1">
            For a century, drivers have paid for roads via fuel taxes at the
            pump. That model is eroding. As vehicles get more efficient and more
            of them go electric, drivers use the same roads while paying less
            fuel tax, or none.
          </Translate>
        </p>
        <p>
          <Translate id="customerStories.nextmove.challenge.p2">
            Oregon's OReGO program, launched in 2015, was the first operational
            road usage charge (RUC) program in the country: drivers pay a
            per-mile fee and get credit for fuel tax paid. NextMove by Cintra,
            the digital venture of global toll road and managed lane operator
            Cintra, has served as a commercial account manager for OReGO and as
            ODOT's partner on its Connected Vehicle Ecosystem.
          </Translate>
        </p>
        <p>
          <Translate id="customerStories.nextmove.challenge.p3">
            Capturing and processing accurate mileage reports from vehicles is
            the hardest part of any road usage charge program. Programs have
            leaned on plug-in devices or manual odometer reporting, and drivers
            have raised privacy and data security as concerns. To scale, an
            account manager needs tamper-resistant, trip-level mileage that
            works across makes and model years and that the driver chooses to
            share.
          </Translate>
        </p>
      </div>
    </section>
  );
}

function HowItWorkedSection() {
  return (
    <section className={styles.timelineSection}>
      <div className={styles.sectionHeader}>
        <span className={styles.sectionEyebrow}>
          <Translate id="customerStories.nextmove.howItWorked.eyebrow">
            The Pilot
          </Translate>
        </span>
        <h2 className={styles.sectionTitle}>
          <Translate id="customerStories.nextmove.howItWorked.title">
            How the pilot worked
          </Translate>
        </h2>
      </div>
      <div className={styles.prose} style={{ marginBottom: '3.5rem' }}>
        <p>
          <Translate id="customerStories.nextmove.howItWorked.p1">
            NextMove built the pilot application and, with ODOT, demonstrated
            that RUC is a commercially and technically viable alternative to
            fuel taxes. DIMO was enlisted to test a blockchain-enabled
            infrastructure alternative for RUC: a single, open connection to
            each vehicle's data, governed by the owner's permission.
          </Translate>
        </p>
        <p>
          <Translate id="customerStories.nextmove.howItWorked.p2">
            Instead of building and maintaining separate integrations for Kia,
            Subaru and Mini, NextMove connected to DIMO's single
            blockchain-driven platform and got the same verified trip and
            mileage data from all three cars.
          </Translate>
        </p>
      </div>

      <div className={styles.stepsContainer}>
        {STEPS.map(step => (
          <div key={step.phase} className={styles.step}>
            <div className={`${styles.stepNumber} ${styles.stepNumberLarge}`}>
              {step.phase}
            </div>
            <div className={styles.stepLine} />
            <div className={styles.stepContent}>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function ResultsSection() {
  return (
    <section className={`${styles.section} ${styles.sectionAlt}`}>
      <div className={styles.sectionHeader}>
        <span className={styles.sectionEyebrow}>
          <Translate id="customerStories.nextmove.results.eyebrow">
            The Outcome
          </Translate>
        </span>
        <h2 className={styles.sectionTitle}>
          <Translate id="customerStories.nextmove.results.title">
            What three cars showed
          </Translate>
        </h2>
        <p className={styles.sectionSubtitle}>
          <Translate id="customerStories.nextmove.results.subtitle">
            Over 31 days, the three-vehicle pilot fleet produced:
          </Translate>
        </p>
      </div>
      <div className={styles.cardsGrid}>
        {RESULTS.map((result, i) => (
          <div key={i} className={styles.card}>
            <div className={styles.cardIcon}>{result.icon}</div>
            <h3 className={styles.cardTitle}>{result.title}</h3>
            <p className={styles.cardDesc}>{result.description}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function PartnerQuoteSection() {
  return (
    <section className={styles.testimonialSection}>
      <div className={styles.testimonialContainer}>
        <blockquote className={styles.testimonialQuote}>
          <Translate id="customerStories.nextmove.quote.taylor">
            "As RUC emerges as a new model to help fund the maintenance and
            construction of road infrastructure, citizens are placing a high
            priority on privacy. Our partnership with DIMO on this project was
            an excellent opportunity to show how blockchain can meet the needs
            of drivers."
          </Translate>
        </blockquote>
        <div className={styles.testimonialAuthor}>Andrew Taylor</div>
        <div className={styles.testimonialRole}>
          <Translate id="customerStories.nextmove.quote.taylorRole">
            Operations, NextMove by Cintra
          </Translate>
        </div>
      </div>
    </section>
  );
}

function WhereElseSection() {
  return (
    <section className={`${styles.section} ${styles.sectionAlt}`}>
      <div className={styles.sectionHeader}>
        <span className={styles.sectionEyebrow}>
          <Translate id="customerStories.nextmove.whereElse.eyebrow">
            Beyond the Pilot
          </Translate>
        </span>
        <h2 className={styles.sectionTitle}>
          <Translate id="customerStories.nextmove.whereElse.title">
            Where else this works
          </Translate>
        </h2>
        <p className={styles.sectionSubtitle}>
          <Translate id="customerStories.nextmove.whereElse.subtitle">
            This was a small test of three cars for one month, with simulated
            payments. It still ran the full loop a state department of
            transportation program needs: owner consent, verified trips,
            per-mile pricing and payment. The same building blocks open up
            opportunities for:
          </Translate>
        </p>
      </div>
      <ul className={styles.takeawaysList}>
        {USE_CASES.map((useCase, i) => (
          <li key={i}>
            <span className={styles.checkIcon}>✓</span>
            {useCase}
          </li>
        ))}
      </ul>
    </section>
  );
}

function DimoQuoteSection() {
  return (
    <section className={styles.testimonialSection}>
      <div className={styles.testimonialContainer}>
        <blockquote className={styles.testimonialQuote}>
          <Translate id="customerStories.nextmove.quote.khessin">
            "Mileage is personal data. In this pilot the owner decided who saw
            it and could take that back at any time. That's how road charging
            should work, and it's what lenders, insurers and the next buyer need
            before they trust a car's miles."
          </Translate>
        </blockquote>
        <div className={styles.testimonialAuthor}>Yevgeny Khessin</div>
        <div className={styles.testimonialRole}>
          <Translate id="customerStories.nextmove.quote.khessinRole">
            CEO and Co-founder, DIMO
          </Translate>
        </div>
      </div>
    </section>
  );
}

function CTASection() {
  return (
    <section className={styles.ctaSection}>
      <div className={styles.ctaContent}>
        <h2 className={styles.ctaTitle}>
          <Translate id="customerStories.nextmove.cta.title">
            Build on DIMO
          </Translate>
        </h2>
        <p className={styles.ctaText}>
          <Translate id="customerStories.nextmove.cta.text">
            Explore the docs and get a developer license in the DIMO Developer
            Console. To learn more about road usage charging and NextMove, see
            NextPass Miles.
          </Translate>
        </p>
        <div className={styles.heroButtons}>
          <Link className={styles.primaryBtn} to={LINKS.external.console}>
            <Translate id="customerStories.nextmove.cta.getDeveloperLicense">
              Get a Developer License
            </Translate>{' '}
            <span className={styles.arrow}>→</span>
          </Link>
          <Link className={styles.secondaryBtn} to={NEXTPASS_MILES_URL}>
            <Translate id="customerStories.nextmove.cta.nextpassMiles">
              NextPass Miles by NextMove
            </Translate>{' '}
            <span className={styles.arrow}>→</span>
          </Link>
        </div>
      </div>
    </section>
  );
}

export default function NextMoveCaseStudy(): ReactNode {
  const { locale, path } = usePageLocale();
  const title = translate({
    id: 'customerStories.nextmove.meta.title',
    message: 'NextMove by Cintra and Oregon DOT Road Usage Charge Pilot | DIMO',
  });
  const description = translate({
    id: 'customerStories.nextmove.meta.description',
    message:
      'How NextMove by Cintra and the Oregon Department of Transportation ran a pay-per-mile road usage charge pilot on DIMO with verified, owner-permissioned trip data from three cars.',
  });
  return (
    <>
      <Head>
        <title>{title}</title>
        <meta name="description" content={description} />
        <meta
          name="keywords"
          content={translate({
            id: 'customerStories.nextmove.meta.keywords',
            message:
              'NextMove by Cintra, ODOT, OReGO, road usage charge, RUC, pay-per-mile, mileage-based user fee, DIMO case study, verified mileage',
          })}
        />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:type" content="article" />
        <meta name="twitter:card" content="summary_large_image" />

        <script type="application/ld+json">
          {JSON.stringify(
            localizeSchema(
              {
                '@context': 'https://schema.org',
                '@type': 'Article',
                headline: translate({
                  id: 'customerStories.nextmove.schema.headline',
                  message:
                    'Paying by the mile, verified by the car: Oregon DOT and NextMove by Cintra test road usage charging on DIMO',
                }),
                description,
                image: {
                  '@type': 'ImageObject',
                  url: 'https://dimo.org/img/nextmove-road-usage.webp',
                  contentUrl: 'https://dimo.org/img/nextmove-road-usage.webp',
                },
                author: {
                  '@type': 'Organization',
                  name: 'DIMO',
                },
                publisher: {
                  '@type': 'Organization',
                  name: 'DIMO',
                  logo: {
                    '@type': 'ImageObject',
                    url: 'https://dimo.org/img/dimo-build-logo-dark.svg',
                  },
                },
                datePublished: '2026-12-03',
                mainEntityOfPage: {
                  '@type': 'WebPage',
                  '@id': 'https://dimo.org/customer-stories/nextmove',
                },
              },
              locale,
              path
            )
          )}
        </script>
      </Head>

      <div className={styles.storyPage}>
        <CustomNavbar dark={true} />

        <Breadcrumbs
          items={[
            {
              name: translate({
                id: 'customerStories.nextmove.body.home.name',
                message: 'Home',
              }),
              url: 'https://dimo.org/',
            },
            {
              name: translate({
                id: 'customerStories.nextmove.body.customerStories.name',
                message: 'Customer Stories',
              }),
              url: 'https://dimo.org/#customer-stories',
            },
            { name: 'NextMove by Cintra' },
          ]}
        />

        <main>
          <HeroSection />
          <OverviewSection />
          <AtAGlanceSection />
          <ChallengeSection />
          <HowItWorkedSection />
          <ResultsSection />
          <PartnerQuoteSection />
          <WhereElseSection />
          <DimoQuoteSection />
          <CTASection />
        </main>

        <FooterTheme />
      </div>
    </>
  );
}
