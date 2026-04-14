'use client'

import React, { useMemo } from 'react'
import { motion } from 'framer-motion'
import { Sparkles } from 'lucide-react'

interface FunnelDataPoint {
    id: string
    label: string
    value: number
    formattedValue: string
    sublabel?: string
    color: string
    percentageOfTop?: number
    estimated?: boolean
}

interface FunnelChartProps {
    data: FunnelDataPoint[]
    maxVal: number
    id?: string
}

export default function FunnelChart({ data, maxVal, id = 'funnel' }: FunnelChartProps) {
    // Constants for SVG drawing
    const width = 340
    const height = 460
    const centerX = width / 2
    const topWidth = 320
    const bottomWidth = 160
    const layerHeight = height / data.length

    // Calculate points for the funnel shape
    const points = useMemo(() => {
        return data.map((point, index) => {
            // Normalize value (0 to 1)
            const normalized = maxVal > 0 ? point.value / maxVal : 0

            // 1. Data-based width
            // This is what the value represents
            let targetWidth = bottomWidth + (normalized * (topWidth - bottomWidth))

            // 2. Skeleton Funnel Width (Geometric Minimum)
            const totalSteps = data.length
            const stepDrop = (totalSteps > 1) ? (topWidth - bottomWidth) / (totalSteps - 1) : 0;
            const skeletonWidth = topWidth - (index * stepDrop)

            // 3. Final Width: Max(Data, Skeleton)
            let w = Math.max(targetWidth, skeletonWidth)

            // Force Step 0 to be full width to anchor the design
            if (index === 0) w = topWidth

            return {
                ...point,
                w
            }
        }).map((point, index, array) => {
            const { w } = point
            const y = index * layerHeight
            const nextY = (index + 1) * layerHeight

            const x1 = centerX - w / 2
            const x2 = centerX + w / 2

            return { x1, x2, y, nextY, ...point }
        })
    }, [data, maxVal, layerHeight])

    // Generate SVG paths for each layer
    // We use Bezier curves to connect the layers smoothly
    const layers = useMemo(() => {
        return points.map((point, i) => {
            const isLast = i === points.length - 1
            const nextPoint = points[i + 1]

            // Current layer coordinates
            const yTop = point.y
            const yBottom = point.y + layerHeight

            // Top widths
            const xLeftTop = point.x1
            const xRightTop = point.x2

            let xLeftBottom, xRightBottom

            if (isLast) {
                // For the last item, just keep straight or taper slightly
                xLeftBottom = xLeftTop
                xRightBottom = xRightTop
            } else {
                xLeftBottom = nextPoint.x1
                xRightBottom = nextPoint.x2
            }

            // Control points for smooth curves (S-shape)
            const cpY = layerHeight / 2 // Control point offset (vertical)

            // Adjust X control points to make the curve smoother relative to the width change

            const path = `
                M ${xLeftTop},${yTop} 
                L ${xRightTop},${yTop}
                C ${xRightTop},${yTop + cpY} ${xRightBottom},${yBottom - cpY} ${xRightBottom},${yBottom}
                L ${xLeftBottom},${yBottom}
                C ${xLeftBottom},${yBottom - cpY} ${xLeftTop},${yTop + cpY} ${xLeftTop},${yTop}
                Z
            `

            return { path, color: point.color, data: point }
        })
    }, [points, layerHeight])

    // Extract base color from first element (assuming uniform color scheme per chart)
    const baseColor = data.length > 0 ? data[0].color : '#4285F4'
    const gradientId = `funnelGradient-${id}`

    return (
        <div className="relative w-full max-w-[340px] mx-auto aspect-[340/460] flex items-center justify-center">
            {/* SVG Funnel */}
            <svg
                viewBox={`0 0 ${width} ${height}`}
                className="w-full h-full drop-shadow-2xl"
                preserveAspectRatio="xMidYMid meet"
                style={{ filter: 'drop-shadow(0 10px 15px rgba(0,0,0,0.1))' }}
            >
                <defs>
                    <linearGradient id={gradientId} x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor={baseColor} stopOpacity="1" />
                        <stop offset="100%" stopColor={baseColor} stopOpacity="0.8" />
                    </linearGradient>
                </defs>

                {layers.map((layer, i) => (
                    <motion.path
                        key={i}
                        d={layer.path}
                        fill={`url(#${gradientId})`}
                        opacity={1}
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: i * 0.05, duration: 0.4 }}
                        className="hover:opacity-90 transition-opacity cursor-pointer group stroke-white/20 stroke-1"
                    />
                ))}
            </svg>

            {/* Labels Overlay */}
            <div className="absolute inset-0 pointer-events-none">
                {layers.map((layer, i) => (
                    <motion.div
                        key={i}
                        className="absolute w-full flex flex-col items-center justify-center text-center px-4"
                        style={{
                            top: `${(i * 100) / data.length}%`,
                            height: `${100 / data.length}%`,
                            gap: '2px'
                        }}
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.2 + (i * 0.05) }}
                    >
                        <div className="flex items-center gap-1 justify-center">
                            <span className="text-xl font-black text-white drop-shadow-lg leading-none">
                                {layer.data.formattedValue}
                            </span>
                            {layer.data.estimated && (
                                <div className="relative group">
                                    <Sparkles className="w-2.5 h-2.5 text-yellow-300 animate-pulse" />
                                </div>
                            )}
                        </div>
                        <span className="text-[10px] font-bold text-white/95 uppercase tracking-widest drop-shadow-sm leading-tight">
                            {layer.data.label}
                        </span>
                        {layer.data.sublabel && (
                            <span className="text-[8px] font-medium text-white/80 max-w-[140px] leading-tight drop-shadow-sm">
                                {layer.data.sublabel}
                            </span>
                        )}
                        {layer.data.percentageOfTop !== undefined && (
                            <div className="mt-1.5">
                                <span className="text-xs font-black text-white px-2.5 py-1 rounded-full bg-black/20 backdrop-blur-md border border-white/10 leading-none">
                                    {layer.data.percentageOfTop}%
                                </span>
                            </div>
                        )}
                    </motion.div>
                ))}
            </div>
        </div>
    )
}
