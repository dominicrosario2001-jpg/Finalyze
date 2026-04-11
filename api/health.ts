export default async function handler(req: any, res: any) {
  res.status(200).json({ 
    status: "ok", 
    env: {
      hasApiKey: !!process.env.GEMINI_API_KEY,
      nodeEnv: process.env.NODE_ENV
    }
  });
}
