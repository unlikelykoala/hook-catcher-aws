import { nanoid } from "nanoid";
import {
  createBin as repoCreateBin,
  findBinById,
  getAllBins as repoGetAllBins,
  deleteBin as repoDeleteBin,
  findExpiredBins,
} from "../db_connections/binRepo";
import {
  deleteAllRequestDocumentsWithBinId,
  findRequestDocumentsByBinId,
} from "../db_connections/requestDocument";
import { deleteAllRequestRecordsByBinId } from "../db_connections/webhookRepo";
import { Bin, BinResponse, BinWithRequestDocuments } from "../types";

const BIN_ID_LENGTH = 10;

export async function createBin(): Promise<BinResponse> {
  const id = nanoid(BIN_ID_LENGTH);
  const bin: Bin = await repoCreateBin(id);

  const inspectUrl = `/bins/${bin.id}`;
  const sendUrl = `/api/hooks/${bin.id}`;

  return {
    bin,
    sendUrl,
    inspectUrl,
  };
}

// service layer function for fetching all bins from the PostgreSQL client
export async function getAllBins(): Promise<Bin[]> {
  const result = await repoGetAllBins();
  return result;
}

export async function getBinWithRequestDocuments(
  id: string,
): Promise<BinWithRequestDocuments> {
  const bin: Bin | null = await findBinById(id);

  if (!bin) {
    throw new Error("Bin not found.");
  }

  if (bin.expires_at < new Date()) {
    throw new Error("Bin has expired.");
  }

  const requests = await findRequestDocumentsByBinId(id);

  return {
    bin,
    requests,
  };
}

export async function deleteBin(id: string): Promise<void> {
  const bin: Bin | null = await findBinById(id);

  if (!bin) {
    throw new Error("Bin not found.");
  }

  await deleteAllRequestsForBin(id);
  await repoDeleteBin(id);
}

export async function deleteAllRequestsForBin(id: string): Promise<void> {
  const bin: Bin | null = await findBinById(id);

  if (!bin) {
    throw new Error("Bin not found.");
  }

  await deleteAllRequestDocumentsWithBinId(id);
  await deleteAllRequestRecordsByBinId(id);
}

export async function cleanupExpiredBins(): Promise<number> {
  const expiredBins = await findExpiredBins();

  for (const bin of expiredBins) {
    await deleteBin(bin.id);
  }

  return expiredBins.length;
}
