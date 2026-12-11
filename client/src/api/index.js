// Ponto único de troca entre mock e back real. As telas só importam `api` daqui.
import { USE_MOCKS } from '../constants.js';
import * as mockApi from './mock/mockApi.js';
import * as realApi from './realApi.js';

export const api = USE_MOCKS ? mockApi : realApi;
