"use client";

import { motion } from "framer-motion";
import { TrendingUp, ShieldCheck, Zap, Globe, BarChart3, Database } from "lucide-react";
import PageHero from "@/components/PageHero";

const tradingServices = [
  {
    title: "PSX Trading Systems",
    desc: "Advanced automated systems optimized for the Pakistan Stock Exchange with real-time analytics.",
    icon: BarChart3,
  },
  {
    title: "PMEX Solutions",
    desc: "Custom algorithms for the Pakistan Mercantile Exchange, ensuring high-speed execution.",
    icon: TrendingUp,
  },
  {
    title: "Binance Automation",
    desc: "Highly secure API-based trading bots for Binance and other major crypto exchanges.",
    icon: Zap,
  },
  {
    title: "Risk Management",
    desc: "AI-driven risk assessment tools that protect your capital through intelligent hedging.",
    icon: ShieldCheck,
  },
  {
    title: "Trading Signals",
    desc: "Machine learning models that provide high-accuracy market entry and exit signals.",
    icon: Globe,
  },
  {
    title: "Big Data Analytics",
    desc: "Deep analysis of historical and real-time market data to identify hidden opportunities.",
    icon: Database,
  },
];

export default function TradingClient() {
  return (
    <div className="pb-24">
      <PageHero
        crumbs={[{ name: "Home", href: "/" }, { name: "Trading" }]}
        title="Precision"
        script="trading algorithms"
        lede="We bridge the gap between financial markets and advanced technology. Our trading solutions are built for speed, accuracy, and maximum ROI."
        kind="pills"
      />
      <div className="container mx-auto px-6">
        <p className="text-xs text-slate-400 dark:text-brand-muted/60 mb-16 border border-slate-200 dark:border-white/5 rounded-xl px-6 py-4 max-w-3xl">
          <strong>Risk Disclaimer:</strong> Algorithmic trading involves significant financial risk. Past performance of any system or strategy is not indicative of future results. All trading technology provided by BITSOL Marketing is for informational and automation purposes only and does not constitute financial advice. Capital invested in financial markets may be lost in part or in full.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-12">
          {tradingServices.map((service, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1 }}
              className="p-8 border-l border-slate-200 dark:border-white/10 hover:border-brand-cyan transition-colors"
            >
              <service.icon className="w-10 h-10 text-brand-cyan mb-6" />
              <h3 className="text-2xl font-bold mb-4 text-slate-900 dark:text-white">{service.title}</h3>
              <p className="text-slate-500 dark:text-brand-muted leading-relaxed">
                {service.desc}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
