'use client'

import React from 'react'
import { motion } from 'framer-motion'
import { Settings, Hammer, Sparkles, Rocket } from 'lucide-react'
import { useTranslations } from 'next-intl'

export default function UnderConstruction({ title, description }: { title?: string, description?: string }) {
    const t = useTranslations('dashboard.under_construction')

    return (
        <div className="flex flex-col items-center justify-center min-h-[70vh] p-8 text-center space-y-8 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')]">
            <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.5 }}
                className="relative"
            >
                <div
                    className="flex h-32 w-32 items-center justify-center rounded-[2.5rem] shadow-inner"
                    style={{ backgroundColor: 'color-mix(in srgb, var(--brand-primary) 14%, white)' }}
                >
                    <Hammer className="w-16 h-16" style={{ color: 'var(--brand-primary)' }} />
                </div>
                <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 10, repeat: Infinity, ease: "linear" }}
                    className="absolute -top-4 -right-4 w-12 h-12 bg-white rounded-full shadow-lg flex items-center justify-center border border-slate-100"
                >
                    <Settings className="w-6 h-6 text-slate-400" />
                </motion.div>
                <motion.div
                    animate={{ y: [0, -10, 0] }}
                    transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                    className="absolute -bottom-4 -left-4 flex h-10 w-10 items-center justify-center rounded-2xl text-white shadow-lg"
                    style={{ backgroundColor: 'var(--brand-secondary)' }}
                >
                    <Sparkles size={20} />
                </motion.div>
            </motion.div>

            <div className="max-w-md space-y-4">
                <h1 className="text-4xl font-black text-slate-900 tracking-tight uppercase">
                    {title || t('title')}
                </h1>
                <p className="text-slate-500 font-medium text-lg leading-relaxed">
                    {description || t('description')}
                </p>

                <div className="pt-8 flex flex-wrap justify-center gap-4">
                    <div
                        className="flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-black uppercase tracking-widest"
                        style={{
                            backgroundColor: 'color-mix(in srgb, var(--brand-tertiary) 24%, white)',
                            color: 'var(--brand-secondary)',
                            borderColor: 'color-mix(in srgb, var(--brand-secondary) 14%, white)',
                        }}
                    >
                        <Rocket size={14} className="animate-pulse" />
                        {t('launch_soon')}
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-3 gap-8 pt-12 opacity-20 filter grayscale">
                <div className="h-24 w-40 bg-slate-200 rounded-3xl animate-pulse"></div>
                <div className="h-24 w-40 bg-slate-200 rounded-3xl animate-pulse [animation-delay:0.2s]"></div>
                <div className="h-24 w-40 bg-slate-200 rounded-3xl animate-pulse [animation-delay:0.4s]"></div>
            </div>
        </div>
    )
}
