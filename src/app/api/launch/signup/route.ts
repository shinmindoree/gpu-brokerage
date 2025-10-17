import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { email, plan, budget, timeline, agree } = body || {}
    if (!email || !agree) {
      return NextResponse.json({ success: false, message: 'invalid' }, { status: 400 })
    }

    // TODO: 연결하려는 이메일 서비스/시트로 전송 (지금은 로그 저장)
    console.log('launch_signup', { email, plan, budget, timeline, agree, at: new Date().toISOString() })

    return NextResponse.json({ success: true })
  } catch (e) {
    return NextResponse.json({ success: false, message: 'error' }, { status: 500 })
  }
}


