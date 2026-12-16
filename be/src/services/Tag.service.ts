import { UserPayload } from "../middleware/VerifyToken";
import prisma from "../utils/prisma";
import { forbidden, notFound, requireString } from "../utils/httpError";

export const getAll = async () => prisma.tag.findMany();

export const getById = async (id: string) => {
  const tag = await prisma.tag.findUnique({ where: { tag_id: id } });
  if (!tag) throw notFound("Tag không tồn tại");
  return tag;
};

// Seller chỉ thao tác được tag trên dataset của mình
const assertDatasetOwner = async (datasetId: string, user: UserPayload) => {
  const dataset = await prisma.dataset.findUnique({ where: { dataset_id: datasetId } });
  if (!dataset) throw notFound("Dataset không tồn tại");
  if (user.role !== "admin" && dataset.seller_id !== user.user_id) {
    throw forbidden("Bạn không phải owner dataset này");
  }
};

export const create = async (body: any, user: UserPayload) => {
  const dataset_id = requireString(body?.dataset_id, "dataset_id", 100);
  const name = requireString(body?.name, "Tên tag", 50);
  await assertDatasetOwner(dataset_id, user);
  return prisma.tag.create({ data: { dataset_id, name } });
};

export const update = async (id: string, body: any, user: UserPayload) => {
  const tag = await getById(id);
  await assertDatasetOwner(tag.dataset_id, user);
  return prisma.tag.update({ where: { tag_id: id }, data: { name: requireString(body?.name, "Tên tag", 50) } });
};

export const remove = async (id: string, user: UserPayload) => {
  const tag = await getById(id);
  await assertDatasetOwner(tag.dataset_id, user);
  return prisma.tag.delete({ where: { tag_id: id } });
};
