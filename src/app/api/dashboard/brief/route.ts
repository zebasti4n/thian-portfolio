
import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/server/db';
import { createServerClient } from '@supabase/ssr';
import { resolveClientId } from '@/lib/utils/resolveClientId';

const ADMIN_OR_AGENT_ROLES = ['administrador', 'admin', 'super_admin', 'agente', 'agent', 'agency_admin', 'company_admin'];

function countWords(value: string) {
    return value.trim().split(/\s+/).filter(Boolean).length;
}

async function getDashboardActor(authUser: { id: string; email?: string | null }) {
    const { rows } = await pool.query(
        `SELECT id, email, client_id, user_type, company_id
         FROM users
         WHERE id = $1 OR email = $2
         LIMIT 1`,
        [authUser.id, authUser.email || null]
    );

    return rows[0] || null;
}

export async function GET(req: NextRequest) {
    try {
        const supabase = createServerClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
            {
                cookies: {
                    get(name: string) { return req.cookies.get(name)?.value },
                },
            }
        );

        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });

        const actor = await getDashboardActor(user);
        if (!actor) {
            return NextResponse.json({ success: false, error: 'Authenticated account is not linked to a company user' }, { status: 404 });
        }

        const userRole = actor?.user_type?.toLowerCase();

        // The brief belongs to the company/client. The authenticated user only defines
        // whether we can use an explicit client target or must resolve their own company.
        const { searchParams } = new URL(req.url);
        const requestedClientId = searchParams.get('clientId');
        const isAdminOrAgent = ADMIN_OR_AGENT_ROLES.includes(userRole);

        const clientIdToResolve = (requestedClientId && isAdminOrAgent)
            ? requestedClientId
            : (actor.client_id || actor.company_id);

        const clientId = await resolveClientId(clientIdToResolve);

        if (!clientId) {
            return NextResponse.json({ success: false, error: 'No company/client associated with this account' }, { status: 400 });
        }

        const { rows } = await pool.query('SELECT * FROM briefs WHERE client_id = $1', [clientId]);

        return NextResponse.json({ success: true, brief: rows[0] || null });
    } catch (error: unknown) {
        console.error('Error in GET /api/dashboard/brief:', error);
        return NextResponse.json(
            { success: false, error: error instanceof Error ? error.message : 'Internal server error' },
            { status: 500 }
        );
    }
}

export async function POST(req: NextRequest) {
    try {
        const supabase = createServerClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
            {
                cookies: {
                    get(name: string) { return req.cookies.get(name)?.value },
                },
            }
        );

        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });

        const body = await req.json();

        const actor = await getDashboardActor(user);
        if (!actor) {
            return NextResponse.json({ success: false, error: 'Authenticated account is not linked to a company user' }, { status: 404 });
        }

        const userRole = actor?.user_type?.toLowerCase();

        const isAdminOrAgent = ADMIN_OR_AGENT_ROLES.includes(userRole);

        const clientIdToResolve = (body.clientId && isAdminOrAgent)
            ? body.clientId
            : (actor.client_id || actor.company_id);

        const clientId = await resolveClientId(clientIdToResolve);

        if (!clientId) {
            return NextResponse.json({ success: false, error: 'No company/client associated with this account' }, { status: 400 });
        }

        const {
            companyDescription,
            portfolio,
            averageTicket,
            currency,
            purchaseRecurrence,
            customerDuration,
            priceAnalysis,
            commercialProcess,
            communicationTone,
            webStrategy,
            socialNetworks,
            hasDatabase,
            databaseLeads,
            competitors,
            coverage,
            coveragePlace,
            gmailAccount
        } = body;

        const normalizedCompanyDescription = typeof companyDescription === 'string'
            ? companyDescription.trim()
            : '';

        if (normalizedCompanyDescription && countWords(normalizedCompanyDescription) > 500) {
            return NextResponse.json(
                { success: false, error: 'Company description must be 500 words or less' },
                { status: 400 }
            );
        }

        const normalizedHasDatabase = typeof hasDatabase === 'string'
            ? ['si', 'true', 'yes'].includes(hasDatabase.toLowerCase())
            : !!hasDatabase;

        await pool.query(`
            INSERT INTO briefs (
                client_id, company_description, portfolio, average_ticket, currency, purchase_recurrence,
                customer_duration, price_analysis, commercial_process, communication_tone,
                web_strategy, social_networks, has_database, database_leads, competitors, coverage,
                coverage_place, gmail_account
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
            ON CONFLICT (client_id) DO UPDATE SET
                company_description = EXCLUDED.company_description,
                portfolio = EXCLUDED.portfolio,
                average_ticket = EXCLUDED.average_ticket,
                currency = EXCLUDED.currency,
                purchase_recurrence = EXCLUDED.purchase_recurrence,
                customer_duration = EXCLUDED.customer_duration,
                price_analysis = EXCLUDED.price_analysis,
                commercial_process = EXCLUDED.commercial_process,
                communication_tone = EXCLUDED.communication_tone,
                web_strategy = EXCLUDED.web_strategy,
                social_networks = EXCLUDED.social_networks,
                has_database = EXCLUDED.has_database,
                database_leads = EXCLUDED.database_leads,
                competitors = EXCLUDED.competitors,
                coverage = EXCLUDED.coverage,
                coverage_place = EXCLUDED.coverage_place,
                gmail_account = EXCLUDED.gmail_account,
                updated_at = NOW()
        `, [
            clientId, normalizedCompanyDescription || null, portfolio, averageTicket || null, currency, purchaseRecurrence || null,
            customerDuration || null, priceAnalysis, commercialProcess, communicationTone,
            JSON.stringify(webStrategy), JSON.stringify(socialNetworks), normalizedHasDatabase,
            databaseLeads || null, JSON.stringify(competitors), coverage, coveragePlace, gmailAccount
        ]);

        return NextResponse.json({ success: true, message: 'Brief saved successfully' });
    } catch (error: unknown) {
        console.error('Error in POST /api/dashboard/brief:', error);
        return NextResponse.json(
            { success: false, error: error instanceof Error ? error.message : 'Internal server error' },
            { status: 500 }
        );
    }
}
