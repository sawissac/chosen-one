import { prisma } from "@/lib/prisma";
import { apiErrorFromException, apiSuccess } from "@/app/api/api";

/**
 * GET /api/profile
 * Returns the singleton Profile row, creating it with defaults if it does not
 * exist yet. Clients call this once on mount to load the saved avatar seed.
 */
export async function GET() {
  try {
    // Upsert on GET so callers never get a 404 on first load.
    const profile = await prisma.profile.upsert({
      where: { id: "singleton" },
      update: {},
      create: { id: "singleton" },
    });
    return apiSuccess(profile);
  } catch (error) {
    return apiErrorFromException(error);
  }
}

/**
 * PATCH /api/profile
 * Updates the singleton Profile.
 *
 * Body: { avatarSeed?: string | null, aiAvatarSeed?: string | null }
 */
export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const { avatarSeed, aiAvatarSeed } = body as {
      avatarSeed?: string | null;
      aiAvatarSeed?: string | null;
    };

    const data: { avatarSeed?: string | null; aiAvatarSeed?: string | null } = {};
    if (avatarSeed !== undefined) data.avatarSeed = avatarSeed;
    if (aiAvatarSeed !== undefined) data.aiAvatarSeed = aiAvatarSeed;

    const profile = await prisma.profile.upsert({
      where: { id: "singleton" },
      update: data,
      create: { id: "singleton", ...data },
    });

    return apiSuccess(profile);
  } catch (error) {
    return apiErrorFromException(error);
  }
}
