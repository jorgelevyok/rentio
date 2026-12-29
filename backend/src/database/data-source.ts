import { DataSource } from 'typeorm';
import { createTypeOrmOptions } from '../config/database.config.js';
import { loadEnvFile } from '../config/load-env.js';

loadEnvFile();

export default new DataSource(createTypeOrmOptions());
