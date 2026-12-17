import "dotenv/config";
import { seedInteractivePython } from "../server/interactive-seed";
import { db } from "../server/db";
try {
  console.log(await seedInteractivePython());
} finally {
  await db.$disconnect();
}
