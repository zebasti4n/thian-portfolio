# SHL Enterprise Dashboard V2

A modern, multi-tenant enterprise dashboard built with Next.js 15, TypeScript, and PostgreSQL.

## Features

- **Multi-Tenant Architecture**: Complete data isolation between companies
- **Authentication**: JWT-based auth with role-based access control
- **Sales CRM**: Opportunity management and pipeline tracking
- **Support Tickets**: Comprehensive ticket system with SLA monitoring
- **Marketing Analytics**: MCP server integration for advanced analytics
- **Modern UI**: Built with Tailwind CSS and Heroicons

## Tech Stack

- **Frontend**: Next.js 15, React, TypeScript, Tailwind CSS
- **Backend**: Next.js API Routes, PostgreSQL, JWT
- **Database**: PostgreSQL with Row Level Security (RLS)
- **Authentication**: JWT tokens with refresh mechanism
- **Styling**: Tailwind CSS with custom components

## Getting Started

1. **Clone and Install**
   ```bash
   git clone <repository>
   cd shl-dashboard-v2
   npm install
   ```

2. **Environment Setup**
   ```bash
   cp .env.example .env.local
   # Configure your database and JWT secret
   ```

3. **Database Setup**
   - Create PostgreSQL database
   - Run migrations to set up tables and RLS policies
   - Seed with initial data

4. **Development**
   ```bash
   npm run dev
   ```

## Project Structure

```
shl-dashboard-v2/
├── src/
│   ├── app/                 # App Router pages and API routes
│   ├── components/          # Reusable UI components
│   ├── lib/                 # Utilities and configurations
│   ├── types/               # TypeScript type definitions
│   └── middleware.ts        # Authentication middleware
├── .env.local               # Environment variables
└── package.json
```

## Environment Variables

```env
DATABASE_URL="postgresql://user:password@localhost:5432/shl_dashboard"
JWT_SECRET="your-jwt-secret-key"
JWT_REFRESH_SECRET="your-jwt-refresh-secret"
NEXTAUTH_URL="http://localhost:3000"
```

## Architecture

This fresh implementation focuses on:
- Clean separation of concerns
- Modern React patterns with proper TypeScript
- Optimized database queries with connection pooling
- Comprehensive error handling and validation
- Scalable component architecture with multi-tenant support

## Contributing

All components are built from scratch with proper TypeScript interfaces and error handling. This is a complete rewrite optimizing lessons learned from previous implementation.

## License

Private Enterprise Application
