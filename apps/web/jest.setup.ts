import '@testing-library/jest-dom';
import {webcrypto} from 'node:crypto';
import {TextEncoder} from 'node:util';
Object.defineProperty(globalThis.crypto,'subtle',{value:webcrypto.subtle,configurable:true});
Object.defineProperty(globalThis,'TextEncoder',{value:TextEncoder,configurable:true});
