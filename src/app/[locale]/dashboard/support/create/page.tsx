'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';

type Category = 
  | 'campaign_performance'
  | 'data_discrepancy'
  | 'technical_issue'
  | 'account_access'
  | 'billing'
  | 'feature_request'
  | 'integration'
  | 'reporting'
  | 'general';

type Priority = 'low' | 'medium' | 'high' | 'critical';

interface AIClassification {
  category: Category;
  priority: Priority;
  confidenceScore: number;
  classificationMethod: 'rule_based' | 'llm' | 'hybrid';
  sentimentScore: number;
  keyIssues: string[];
  reasoning: string;
}

interface TicketResponse {
  success: boolean;
  ticket: {
    id: string;
    ticketNumber: string;
    title: string;
    category: Category;
    priority: Priority;
    status: string;
    slaFirstResponseDue: string;
    slaDueDate: string;
    createdAt: string;
  };
  aiClassification?: AIClassification;
}

export default function CreateTicketPage() {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);  
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<Category | ''>('');
  const [selectedPriority, setSelectedPriority] = useState<Priority | ''>('');
  const [aiSuggestion, setAiSuggestion] = useState<AIClassification | null>(null);
  const [showAiPreview, setShowAiPreview] = useState(false);
  const [createdTicket, setCreatedTicket] = useState<TicketResponse['ticket'] | null>(null);

  const categories: { value: Category; label: string; description: string }[] = [
    { value: 'campaign_performance', label: 'Campaign Performance', description: 'Issues with campaign results, CTR, conversions' },
    { value: 'data_discrepancy', label: 'Data Discrepancy', description: 'Reporting mismatches, data accuracy issues' },
    { value: 'technical_issue', label: 'Technical Issue', description: 'Platform bugs, errors, system problems' },
    { value: 'account_access', label: 'Account Access', description: 'Login issues, permissions, user management' },
    { value: 'billing', label: 'Billing', description: 'Invoices, payments, pricing questions' },
    { value: 'feature_request', label: 'Feature Request', description: 'New feature suggestions, enhancements' },
    { value: 'integration', label: 'Integration', description: 'API, third-party connections, data sync' },
    { value: 'reporting', label: 'Reporting', description: 'Custom reports, dashboard issues' },
    { value: 'general', label: 'General Inquiry', description: 'General questions and other topics' },
  ];

  const priorities: { value: Priority; label: string; color: string }[] = [
    { value: 'low', label: 'Low', color: 'bg-gray-100 text-gray-700' },
    { value: 'medium', label: 'Medium', color: 'bg-blue-100 text-blue-700' },
    { value: 'high', label: 'High', color: 'bg-orange-100 text-orange-700' },
    { value: 'critical', label: 'Critical', color: 'bg-red-100 text-red-700' },
  ];

  const handleAiPreview = async () => {
    if (!title.trim() || !description.trim()) {
      setError('Please provide both title and description for AI analysis');
      return;
    }

    setIsAnalyzing(true);
    setError(null);
    setAiSuggestion(null);

    try {
      const response = await fetch('/api/support/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          companyId: 'company_techcorp',
          customerId: '550e8400-e29b-41d4-a716-446655440001',
          createdByUserId: '550e8400-e29b-41d4-a716-446655440001',
          source: 'web',
          preview: true,
        }),
      });

      const data = await response.json();

      if (data.success && data.aiClassification) {
        setAiSuggestion(data.aiClassification);
        setShowAiPreview(true);
        
        if (!selectedCategory) {
          setSelectedCategory(data.aiClassification.category);
        }
        if (!selectedPriority) {
          setSelectedPriority(data.aiClassification.priority);
        }
      } else {
        setError('Unable to get AI analysis. Please select category and priority manually.');
      }
    } catch (err) {
      console.error('AI preview error:', err);
      setError('Failed to analyze ticket. Please try again.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!title.trim() || !description.trim()) {
      setError('Please provide both title and description');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const response = await fetch('/api/support/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          category: selectedCategory || undefined,
          priority: selectedPriority || undefined,
          // TODO: Get these from user session context
          companyId: 'company_techcorp',
          customerId: '550e8400-e29b-41d4-a716-446655440001',
          createdByUserId: '550e8400-e29b-41d4-a716-446655440001',
          source: 'web',
        }),
      });

      const data: TicketResponse = await response.json();

      if (data.success && data.ticket) {
        setCreatedTicket(data.ticket);
        setShowSuccess(true);
        
        // Reset form
        setTitle('');
        setDescription('');
        setSelectedCategory('');
        setSelectedPriority('');
        setAiSuggestion(null);
        setShowAiPreview(false);
      } else {
        setError(data.success === false ? 'Failed to create ticket' : 'Unknown error occurred');
      }
    } catch (err) {
      console.error('Submit error:', err);
      setError('Failed to create ticket. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatSlaTime = (isoDate: string) => {
    const date = new Date(isoDate);
    const now = new Date();
    const diffMs = date.getTime() - now.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    
    if (diffHours < 1) return `${diffMins} minutes`;
    if (diffHours < 24) return `${diffHours} hours`;
    return `${Math.floor(diffHours / 24)} days`;
  };

  const getPriorityColor = (priority: Priority) => {
    return priorities.find(p => p.value === priority)?.color || 'bg-gray-100 text-gray-700';
  };

  const getCategoryLabel = (category: Category) => {
    return categories.find(c => c.value === category)?.label || category;
  };

  // Success screen
  if (showSuccess && createdTicket) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-3xl">
        <Card className="border-green-200 bg-green-50">
          <CardHeader>
            <div className="flex items-center gap-2 mb-2">
              <div className="w-12 h-12 rounded-full bg-green-500 flex items-center justify-center">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <div>
                <CardTitle className="text-green-900">Support Ticket Created!</CardTitle>
                <CardDescription className="text-green-700">
                  Your ticket has been submitted successfully
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="bg-white rounded-lg p-4 border border-green-200">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-500">Ticket Number</p>
                  <p className="text-lg font-mono font-semibold text-gray-900">
                    {createdTicket.ticketNumber}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Status</p>
                  <Badge className="mt-1 bg-blue-100 text-blue-700 hover:bg-blue-100">
                    {createdTicket.status}
                  </Badge>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Priority</p>
                  <Badge className={`mt-1 ${getPriorityColor(createdTicket.priority)} hover:${getPriorityColor(createdTicket.priority)}`}>
                    {createdTicket.priority}
                  </Badge>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Category</p>
                  <p className="text-sm font-medium text-gray-900">
                    {getCategoryLabel(createdTicket.category)}
                  </p>
                </div>
              </div>
            </div>

            <Alert className="bg-blue-50 border-blue-200">
              <AlertDescription className="text-blue-900">
                <div className="font-semibold mb-2">⏱️ Service Level Expectations</div>
                <ul className="space-y-1 text-sm">
                  <li>
                    • <strong>First Response:</strong> Within {formatSlaTime(createdTicket.slaFirstResponseDue)}
                  </li>
                  <li>
                    • <strong>Resolution Target:</strong> Within {formatSlaTime(createdTicket.slaDueDate)}
                  </li>
                </ul>
              </AlertDescription>
            </Alert>

            <div className="bg-white rounded-lg p-4 border">
              <h4 className="font-semibold text-gray-900 mb-2">What happens next?</h4>
              <ol className="space-y-2 text-sm text-gray-600">
                <li>1. Your ticket has been automatically assigned to the best-suited support team</li>
                <li>2. A support agent will review your issue and respond within the SLA timeframe</li>
                <li>3. You'll receive email notifications for all updates</li>
                <li>4. You can track progress and add comments using the ticket number</li>
              </ol>
            </div>

            <div className="flex gap-3 pt-4">
              <Button 
                onClick={() => router.push(`/dashboard/support/tickets/${createdTicket.id}`)}
                className="flex-1"
              >
                View Ticket Details
              </Button>
              <Button 
                variant="outline"
                onClick={() => {
                  setShowSuccess(false);
                  setCreatedTicket(null);
                }}
                className="flex-1"
              >
                Create Another Ticket
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Form screen
  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Create Support Ticket</h1>
        <p className="text-gray-600 mt-2">
          Submit a support request and our AI will automatically categorize and route it to the right team
        </p>
      </div>

      {error && (
        <Alert className="mb-6 bg-red-50 border-red-200">
          <AlertDescription className="text-red-900">{error}</AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Form */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Ticket Details</CardTitle>
            <CardDescription>
              Describe your issue and we'll help you get it resolved quickly
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Title */}
              <div>
                <Label htmlFor="title">
                  Title <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Brief summary of your issue..."
                  className="mt-1"
                  maxLength={200}
                  required
                />
                <p className="text-xs text-gray-500 mt-1">
                  {title.length}/200 characters
                </p>
              </div>

              {/* Description */}
              <div>
                <Label htmlFor="description">
                  Description <span className="text-red-500">*</span>
                </Label>
                <textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Please provide detailed information about your issue, including any error messages, steps to reproduce, or relevant context..."
                  className="mt-1 w-full min-h-[200px] px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                />
                <p className="text-xs text-gray-500 mt-1">
                  Be as specific as possible to help us resolve your issue faster
                </p>
              </div>

              {/* AI Preview Button */}
              <div className="flex gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleAiPreview}
                  disabled={isAnalyzing || !title.trim() || !description.trim()}
                  className="flex-1"
                >
                  {isAnalyzing ? (
                    <>
                      <svg className="animate-spin -ml-1 mr-2 h-4 w-4" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      Analyzing with AI...
                    </>
                  ) : (
                    <>
                      <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                      </svg>
                      Get AI Suggestions
                    </>
                  )}
                </Button>
              </div>

              {/* Category & Priority (Manual Override) */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="category">Category {aiSuggestion && '(AI Suggested)'}</Label>
                  <select
                    id="category"
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value as Category)}
                    className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Let AI decide...</option>
                    {categories.map((cat) => (
                      <option key={cat.value} value={cat.value}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <Label htmlFor="priority">Priority {aiSuggestion && '(AI Suggested)'}</Label>
                  <select
                    id="priority"
                    value={selectedPriority}
                    onChange={(e) => setSelectedPriority(e.target.value as Priority)}
                    className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Let AI decide...</option>
                    {priorities.map((pri) => (
                      <option key={pri.value} value={pri.value}>
                        {pri.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Submit Button */}
              <div className="flex gap-3 pt-4">
                <Button
                  type="submit"
                  disabled={isSubmitting || !title.trim() || !description.trim()}
                  className="flex-1"
                >
                  {isSubmitting ? 'Creating Ticket...' : 'Submit Ticket'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => router.push('/dashboard/support')}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* AI Insights Sidebar */}
        <div className="space-y-6">
          {/* AI Preview Card */}
          {showAiPreview && aiSuggestion && (
            <Card className="border-purple-200 bg-purple-50">
              <CardHeader>
                <CardTitle className="text-purple-900 flex items-center gap-2">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                  </svg>
                  AI Analysis
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="text-xs text-purple-700 font-semibold mb-1">SUGGESTED CATEGORY</p>
                  <Badge className="bg-purple-600 text-white hover:bg-purple-600">
                    {getCategoryLabel(aiSuggestion.category)}
                  </Badge>
                </div>

                <div>
                  <p className="text-xs text-purple-700 font-semibold mb-1">SUGGESTED PRIORITY</p>
                  <Badge className={getPriorityColor(aiSuggestion.priority)}>
                    {aiSuggestion.priority}
                  </Badge>
                </div>

                <div>
                  <p className="text-xs text-purple-700 font-semibold mb-1">CONFIDENCE</p>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 bg-white rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-purple-600 h-full transition-all duration-500"
                        style={{ width: `${aiSuggestion.confidenceScore * 100}%` }}
                      />
                    </div>
                    <span className="text-sm font-semibold text-purple-900">
                      {Math.round(aiSuggestion.confidenceScore * 100)}%
                    </span>
                  </div>
                </div>

                {aiSuggestion.keyIssues.length > 0 && (
                  <div>
                    <p className="text-xs text-purple-700 font-semibold mb-2">KEY ISSUES DETECTED</p>
                    <div className="flex flex-wrap gap-1">
                      {aiSuggestion.keyIssues.map((issue, idx) => (
                        <Badge key={idx} variant="outline" className="text-xs border-purple-300 text-purple-800">
                          {issue}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <p className="text-xs text-purple-700 font-semibold mb-1">SENTIMENT</p>
                  <div className="flex items-center gap-2">
                    {aiSuggestion.sentimentScore > 0.2 ? (
                      <Badge className="bg-green-100 text-green-700">Positive</Badge>
                    ) : aiSuggestion.sentimentScore < -0.2 ? (
                      <Badge className="bg-red-100 text-red-700">Negative</Badge>
                    ) : (
                      <Badge className="bg-gray-100 text-gray-700">Neutral</Badge>
                    )}
                  </div>
                </div>

                <div className="bg-white rounded p-3 text-xs text-gray-600 border border-purple-200">
                  <p className="font-semibold text-purple-900 mb-1">AI Reasoning:</p>
                  {aiSuggestion.reasoning}
                </div>

                <p className="text-xs text-purple-700 italic">
                  ℹ️ You can override these suggestions by selecting different options above
                </p>
              </CardContent>
            </Card>
          )}

          {/* Help Card */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">💡 Tips for Better Support</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-gray-600 space-y-3">
              <div>
                <p className="font-semibold text-gray-900">Be Specific</p>
                <p>Include error messages, screenshots, and steps to reproduce</p>
              </div>
              <div>
                <p className="font-semibold text-gray-900">Use AI Analysis</p>
                <p>Click "Get AI Suggestions" to see how we'll categorize your ticket</p>
              </div>
              <div>
                <p className="font-semibold text-gray-900">Check Status</p>
                <p>You'll receive a ticket number to track progress</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
