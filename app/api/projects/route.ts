import { apiError, apiErrorFromException, apiSuccess } from "@/app/api/api";
import { prisma } from "@/lib/prisma";

/**
 * GET /api/projects — list all projects.
 */
export async function GET() {
  try {
    const projects = await prisma.project.findMany({
      orderBy: { createdAt: "desc" },
    });
    return apiSuccess(projects);
  } catch (error) {
    return apiErrorFromException(error);
  }
}

/**
 * POST /api/projects — create a project. Body: { name, description? }.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, description } = body ?? {};

    if (typeof name !== "string" || name.trim().length === 0) {
      return apiError("`name` is required");
    }

    const project = await prisma.project.create({
      data: {
        name,
        description: typeof description === "string" ? description : null,
      },
    });
    return apiSuccess(project, 201);
  } catch (error) {
    return apiErrorFromException(error);
  }
}
