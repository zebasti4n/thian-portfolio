import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { getUserFromRequest } from '@/lib/supabase/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getUserFromRequest()
    if (!user) return NextResponse.json({ error: 'Sesión expirada' }, { status: 401 })

    const { id: clientId } = await context.params
    const formData = await request.formData()
    const file = formData.get('file') as File

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 })
    }

    // Validate file type
    const allowedMimes = ['application/pdf', 'image/png', 'image/jpeg', 'application/postscript']
    if (!allowedMimes.includes(file.type)) {
      return NextResponse.json({ error: 'Invalid file type. Allowed: PDF, PNG, JPG, AI' }, { status: 400 })
    }

    // Generate unique filename
    const fileExtension = file.name.split('.').pop() || 'pdf'
    const timestamp = Date.now()
    const fileName = `${clientId}-manual-${timestamp}.${fileExtension}`
    const bucketPath = `brand-manuals/${clientId}/${fileName}`

    // Upload to Supabase Storage
    const fileBuffer = await file.arrayBuffer()
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('brand-manuals')
      .upload(bucketPath, fileBuffer, {
        contentType: file.type,
        upsert: false
      })

    if (uploadError) {
      console.error('Upload error:', uploadError)
      console.error('Bucket path:', bucketPath)
      // If bucket doesn't exist, try to create it or use fallback
      return NextResponse.json({
        error: `Failed to upload file: ${uploadError.message}`,
        details: uploadError
      }, { status: 500 })
    }

    // Get public URL
    const { data: publicUrl } = supabase.storage
      .from('brand-manuals')
      .getPublicUrl(bucketPath)

    // Update client with brand_manual_url
    const { error: updateError } = await supabase
      .from('clients')
      .update({
        brand_manual_url: publicUrl.publicUrl,
        brand_manual: true
      })
      .eq('id', clientId)

    if (updateError) {
      console.error('Update error:', updateError)
      return NextResponse.json({ error: 'Failed to save file reference' }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      url: publicUrl.publicUrl,
      message: 'File uploaded successfully'
    }, { status: 201 })

  } catch (err: any) {
    console.error('Error uploading manual:', err)
    return NextResponse.json({ error: 'Error uploading file' }, { status: 500 })
  }
}
