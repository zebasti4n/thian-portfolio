'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { useTranslations } from 'next-intl'
import { Skeleton } from "@/components/ui/skeleton"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts'
import { AlertCircle, DollarSign, MousePointer2, Eye, Target, Percent } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

interface AnalyticsAdsGoogleProps {
    dateRange: string
    companyId?: string
    clientId?: string
}

export default function AnalyticsAdsGoogle({ dateRange, companyId, clientId }: AnalyticsAdsGoogleProps) {
    const t = useTranslations('analytics')
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [data, setData] = useState<any>(null)

    useEffect(() => {
        async function fetchData() {
            setLoading(true)
            setError(null)
            try {
                // Calculate dates based on dateRange string (e.g., '30daysAgo', '7daysAgo')
                // This logic should match what's used in other components or move to a utility
                const end = new Date()
                const start = new Date()

                if (dateRange === '7daysAgo') {
                    start.setDate(end.getDate() - 7)
                } else if (dateRange === '30daysAgo') {
                    start.setDate(end.getDate() - 30)
                } else if (dateRange === 'lastMonth') {
                    start.setMonth(start.getMonth() - 1)
                    start.setDate(1)
                    end.setDate(0) // Last day of previous month
                } else {
                    // Default 30 days
                    start.setDate(end.getDate() - 30)
                }

                const startDate = start.toISOString().split('T')[0]
                const endDate = end.toISOString().split('T')[0]

                const params = new URLSearchParams({
                    startDate,
                    endDate
                })

                if (companyId) params.append('companyId', companyId)
                if (clientId) params.append('clientId', clientId)

                const res = await fetch(`/api/analytics/ads/google?${params.toString()}`)

                if (!res.ok) {
                    const err = await res.json()
                    throw new Error(err.message || 'Failed to fetch data')
                }

                const json = await res.json()
                setData(json)
            } catch (err: any) {
                console.error('Google Ads Fetch Error:', err)
                setError(err.message)
            } finally {
                setLoading(false)
            }
        }

        if (companyId || clientId) {
            fetchData()
        }
    }, [dateRange, companyId, clientId])

    if (loading) {
        return <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                {[1, 2, 3, 4].map((i) => (
                    <Skeleton key={i} className="h-32 rounded-xl" />
                ))}
            </div>
            <Skeleton className="h-[400px] rounded-xl" />
        </div>
    }

    if (error) {
        return (
            <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Error</AlertTitle>
                <AlertDescription>
                    {error}
                    <div className="mt-2 text-xs opacity-80">
                        Make sure the Google Ads ID is configured for this client and that you have re-authenticated with Google to grant Ads permissions.
                    </div>
                </AlertDescription>
            </Alert>
        )
    }

    if (!data) return null

    const { totals, campaigns, daily } = data

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* KPI Cards */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                <KpiCard
                    title="Inversión"
                    value={`$${totals.spend.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                    icon={DollarSign}
                    color="text-emerald-500"
                    bg="bg-emerald-50"
                />
                <KpiCard
                    title="Impresiones"
                    value={totals.impressions.toLocaleString()}
                    icon={Eye}
                    color="text-blue-500"
                    bg="bg-blue-50"
                />
                <KpiCard
                    title="Clicks"
                    value={totals.clicks.toLocaleString()}
                    icon={MousePointer2}
                    color="text-indigo-500"
                    bg="bg-indigo-50"
                />
                <KpiCard
                    title="CTR"
                    value={`${totals.ctr.toFixed(2)}%`}
                    icon={Percent}
                    color="text-purple-500"
                    bg="bg-purple-50"
                />
                <KpiCard
                    title="CPC Promedio"
                    value={`$${totals.cpc.toFixed(2)}`}
                    icon={DollarSign}
                    color="text-orange-500"
                    bg="bg-orange-50"
                />
                <KpiCard
                    title="Conversiones"
                    value={totals.conversions.toLocaleString()}
                    icon={Target}
                    color="text-rose-500"
                    bg="bg-rose-50"
                />
            </div>

            {/* Chart */}
            <Card>
                <CardHeader>
                    <CardTitle>Rendimiento Diario</CardTitle>
                    <CardDescription>Inversión vs Conversiones en el periodo seleccionado</CardDescription>
                </CardHeader>
                <CardContent className="h-[400px]">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={daily}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                            <XAxis
                                dataKey="date"
                                tickFormatter={(val) => {
                                    const d = new Date(val);
                                    return `${d.getDate()}/${d.getMonth() + 1}`;
                                }}
                                tick={{ fontSize: 12, fill: '#64748B' }}
                                axisLine={false}
                                tickLine={false}
                            />
                            <YAxis yAxisId="left" orientation="left" stroke="#10B981" />
                            <YAxis yAxisId="right" orientation="right" stroke="#F43F5E" />
                            <Tooltip
                                contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                                cursor={{ fill: '#F1F5F9' }}
                            />
                            <Legend />
                            <Bar yAxisId="left" dataKey="spend" name="Inversión ($)" fill="#10B981" radius={[4, 4, 0, 0]} />
                            <Bar yAxisId="right" dataKey="conversions" name="Conversiones" fill="#F43F5E" radius={[4, 4, 0, 0]} />
                        </BarChart>
                    </ResponsiveContainer>
                </CardContent>
            </Card>

            {/* Campaigns Table */}
            <Card>
                <CardHeader>
                    <CardTitle>Rendimiento de Campañas</CardTitle>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Campaña</TableHead>
                                <TableHead>Estado</TableHead>
                                <TableHead className="text-right">Inversión</TableHead>
                                <TableHead className="text-right">Impresiones</TableHead>
                                <TableHead className="text-right">Clicks</TableHead>
                                <TableHead className="text-right">CTR</TableHead>
                                <TableHead className="text-right">Conv.</TableHead>
                                <TableHead className="text-right">Cost/Conv.</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {campaigns.map((c: any) => (
                                <TableRow key={c.id}>
                                    <TableCell className="font-medium">{c.name}</TableCell>
                                    <TableCell>
                                        <Badge variant={c.status === 'ENABLED' ? 'default' : 'secondary'}>
                                            {c.status}
                                        </Badge>
                                    </TableCell>
                                    <TableCell className="text-right">${c.spend.toFixed(2)}</TableCell>
                                    <TableCell className="text-right">{c.impressions.toLocaleString()}</TableCell>
                                    <TableCell className="text-right">{c.clicks.toLocaleString()}</TableCell>
                                    <TableCell className="text-right">{c.ctr.toFixed(2)}%</TableCell>
                                    <TableCell className="text-right">{c.conversions.toFixed(0)}</TableCell>
                                    <TableCell className="text-right">
                                        {c.conversions > 0 ? `$${(c.spend / c.conversions).toFixed(2)}` : '-'}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    )
}

function KpiCard({ title, value, icon: Icon, color, bg }: any) {
    return (
        <Card className="overflow-hidden">
            <CardContent className="p-6">
                <div className="flex items-center justify-between space-x-4">
                    <div className="flex items-center justify-center w-12 h-12 rounded-full bg-slate-100">
                        <Icon className={`w-6 h-6 ${color}`} />
                    </div>
                    <div className="text-right">
                        <p className="text-sm font-medium text-muted-foreground">{title}</p>
                        <h3 className="text-2xl font-bold">{value}</h3>
                    </div>
                </div>
            </CardContent>
        </Card>
    )
}
