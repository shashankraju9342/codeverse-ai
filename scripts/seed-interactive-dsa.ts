import "dotenv/config";
import { seedInteractiveDsa } from "../server/interactive-dsa-seed";

const result = await seedInteractiveDsa();
console.log(result);
process.exit(0);
