import prisma from "../utils/prisma";
import { badRequest, conflict, notFound, optionalString, requireString } from "../utils/httpError";

export const getAll = async () => {
  return await prisma.category.findMany({ orderBy: { created_at: "asc" } });
};

export const getById = async (id: string) => {
  return await prisma.category.findUnique({
    where: { category_id: id },
  });
};

const assertNameFree = async (name: string, exceptId?: string) => {
  const existed = await prisma.category.findFirst({
    where: {
      name: { equals: name, mode: "insensitive" },
      ...(exceptId ? { category_id: { not: exceptId } } : {}),
    },
  });
  if (existed) throw conflict("Tên danh mục đã tồn tại");
};

export const create = async (body: any) => {
  const name = requireString(body?.name, "Tên danh mục", 100);
  const description = optionalString(body?.description, "Mô tả", 1000);
  await assertNameFree(name);
  return await prisma.category.create({ data: { name, description } });
};

export const update = async (id: string, body: any) => {
  if (!(await getById(id))) throw notFound("Không tìm thấy danh mục");
  const data: { name?: string; description?: string | null } = {};
  if (body?.name !== undefined) {
    data.name = requireString(body.name, "Tên danh mục", 100);
    await assertNameFree(data.name, id);
  }
  if (body?.description !== undefined) data.description = optionalString(body.description, "Mô tả", 1000);
  if (Object.keys(data).length === 0) throw badRequest("Không có dữ liệu để cập nhật");

  return await prisma.category.update({ where: { category_id: id }, data });
};

export const remove = async (id: string) => {
  const category = await prisma.category.findUnique({
    where: { category_id: id },
    include: { _count: { select: { datasets: true } } },
  });
  if (!category) throw notFound("Không tìm thấy danh mục");
  if (category._count.datasets > 0) {
    throw conflict(`Danh mục đang có ${category._count.datasets} dataset, không thể xoá`);
  }
  return await prisma.category.delete({ where: { category_id: id } });
};
