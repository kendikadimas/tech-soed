"use client";

import React, { useState, useEffect } from 'react';
import {
  HeroSection,
  ClientsSection,
  AboutSection,
  ServicesSection,
  PortfolioSection,
  PricingSection,
  OrderProcessSection,
  TestimonialsSection,
  FaqSection,
  LatestArticles,
  CtaSection,
  ScrollToTop,
  OrderModal,
  ContactSection,
} from './components';
import type { ProjectItem } from '@/lib/projects';
import type { PublishedArticle } from '@/lib/articles';

interface LandingPageClientProps {
  initialProjects?: ProjectItem[];
  initialArticles?: PublishedArticle[];
}

export default function LandingPageClient({
  initialProjects,
  initialArticles,
}: LandingPageClientProps) {
  const [scrolled, setScrolled] = useState(false);
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);
  const [selectedPackage, setSelectedPackage] = useState({ name: '', price: '', category: '' });

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 200);
    window.addEventListener('scroll', handleScroll);

    const scrollToHash = () => {
      if (window.location.hash) {
        const id = window.location.hash.replace('#', '');
        const element = document.getElementById(id);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth' });
        }
      }
    };

    // Delayed trigger after DOM renders
    const timer = setTimeout(scrollToHash, 200);
    window.addEventListener('hashchange', scrollToHash);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('hashchange', scrollToHash);
    };
  }, []);

  const handleOrderClick = (pkg: { name: string; price: string; category: string }) => {
    setSelectedPackage(pkg);
    setIsOrderModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 font-sans text-slate-900 dark:text-white transition-colors overflow-x-hidden">
      <style dangerouslySetInnerHTML={{
        __html: `
        @keyframes scroll {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .animate-scroll {
          animation: scroll 30s linear infinite;
        }
        .animate-scroll:hover {
          animation-play-state: paused;
        }
      `}} />

      <HeroSection initialProjects={initialProjects} />
      <ClientsSection />
      <div className="content-auto">
        <AboutSection />
        <ServicesSection />
        <PortfolioSection initialProjects={initialProjects} />
        <PricingSection onOrderClick={handleOrderClick} />
        <OrderProcessSection />
        <TestimonialsSection />
        <LatestArticles initialArticles={initialArticles} />
        <FaqSection />
        <CtaSection />
      </div>
      <ContactSection />
      <ScrollToTop visible={scrolled} />
      <OrderModal
        isOpen={isOrderModalOpen}
        onClose={() => setIsOrderModalOpen(false)}
        selectedPackage={selectedPackage}
      />
    </div>
  );
}
