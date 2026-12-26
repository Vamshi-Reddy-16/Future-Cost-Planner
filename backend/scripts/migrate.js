#!/usr/bin/env node
import mongoose from 'mongoose';
import { createModels } from '../db/models.js';

const uri = process.env.MONGODB_URI;
if (!uri) throw new Error('MONGODB_URI is required');
await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
const models = createModels(mongoose);
for (const model of Object.values(models)) await model.createIndexes();
console.log(JSON.stringify({ status: 'migrated', database: mongoose.connection.name, models: Object.keys(models) }));
await mongoose.disconnect();
