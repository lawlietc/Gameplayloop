import fs from 'node:fs';
import path from 'node:path';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import { IMAGE_LIMITS } from './constants';
import type {
  LocaleLoopCopy,
  RawGameData,
  RawLocaleData,
  RawLoop,
  ValidationIssue,
  ValidationResult,
} from './types';

const MAX_COVER_BYTES = IMAGE_LIMITS.coverMaxBytes;
const MAX_NODE_IMAGE_BYTES = IMAGE_LIMITS.nodeMaxBytes;

function loadSchema(schemaFilename: string): object {
  const schemaPath = path.resolve(process.cwd(), 'schemas', schemaFilename);
  return JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
}

function createValidators() {
  const ajv = new Ajv({ allErrors: true, strict: false });
  addFormats(ajv);
  const validateGame = ajv.compile<RawGameData>(loadSchema('game.schema.json'));
  const validateLocale = ajv.compile<RawLocaleData>(loadSchema('locale.schema.json'));
  return { validateGame, validateLocale };
}

function checkImageAsset(
  gameId: string,
  gameDir: string,
  imagePath: string | null | undefined,
  maxBytes: number,
  fieldName: string,
  issues: ValidationIssue[],
): void {
  if (!imagePath || imagePath.startsWith('https://')) {
    return;
  }
  const resolved = path.resolve(gameDir, imagePath);
  if (!fs.existsSync(resolved)) {
    issues.push({
      gameId,
      file: 'data.json',
      code: 'IMAGE_NOT_FOUND',
      message: `${fieldName} references missing local file: ${imagePath}`,
    });
    return;
  }
  const stat = fs.statSync(resolved);
  const header = Buffer.alloc(12);
  const fd = fs.openSync(resolved, 'r');
  try {
    fs.readSync(fd, header, 0, 12, 0);
  } finally {
    fs.closeSync(fd);
  }
  const isValidWebpHeader =
    header.subarray(0, 4).toString('ascii') === 'RIFF' &&
    header.subarray(8, 12).toString('ascii') === 'WEBP';
  if (!isValidWebpHeader) {
    issues.push({
      gameId,
      file: imagePath,
      code: 'INVALID_WEBP',
      message: `${fieldName} is not a valid WebP image file`,
    });
  }
  if (stat.size > maxBytes) {
    issues.push({
      gameId,
      file: imagePath,
      code: 'IMAGE_TOO_LARGE',
      message: `${fieldName} (${Math.round(stat.size / 1024)} KB) exceeds limit of ${Math.round(maxBytes / 1024)} KB`,
    });
  }
}

function validateLoopTopology(
  gameId: string,
  gameDir: string,
  loopName: 'core' | 'signature' | 'meta',
  loop: RawLoop,
  issues: ValidationIssue[],
): void {
  const nodeIds = new Set<string>();
  const degree = new Map<string, number>();

  for (const node of loop.nodes) {
    if (nodeIds.has(node.id)) {
      issues.push({
        gameId,
        file: 'data.json',
        code: 'DUPLICATE_NODE_ID',
        message: `Duplicate node id "${node.id}" in loops.${loopName}`,
      });
    }
    nodeIds.add(node.id);
    degree.set(node.id, 0);
    checkImageAsset(
      gameId,
      gameDir,
      node.image,
      MAX_NODE_IMAGE_BYTES,
      `loops.${loopName}.nodes.${node.id}.image`,
      issues,
    );
  }

  const adjacency = new Map<string, Set<string>>();
  for (const id of nodeIds) {
    adjacency.set(id, new Set<string>());
  }

  const edgeIds = new Set<string>();
  for (const edge of loop.edges) {
    if (edgeIds.has(edge.id)) {
      issues.push({
        gameId,
        file: 'data.json',
        code: 'DUPLICATE_EDGE_ID',
        message: `Duplicate edge id "${edge.id}" in loops.${loopName}`,
      });
    }
    edgeIds.add(edge.id);

    const hasSource = nodeIds.has(edge.source);
    const hasTarget = nodeIds.has(edge.target);

    if (!hasSource) {
      issues.push({
        gameId,
        file: 'data.json',
        code: 'DANGLING_EDGE',
        message: `Edge "${edge.id}" in loops.${loopName} references missing source node "${edge.source}"`,
      });
    } else {
      degree.set(edge.source, (degree.get(edge.source) ?? 0) + 1);
    }

    if (!hasTarget) {
      issues.push({
        gameId,
        file: 'data.json',
        code: 'DANGLING_EDGE',
        message: `Edge "${edge.id}" in loops.${loopName} references missing target node "${edge.target}"`,
      });
    } else {
      degree.set(edge.target, (degree.get(edge.target) ?? 0) + 1);
    }

    if (hasSource && hasTarget) {
      adjacency.get(edge.source)?.add(edge.target);
      adjacency.get(edge.target)?.add(edge.source);
    }
  }

  let hasIsolated = false;
  for (const [nodeId, count] of degree.entries()) {
    if (count === 0) {
      hasIsolated = true;
      issues.push({
        gameId,
        file: 'data.json',
        code: 'ISOLATED_NODE',
        message: `Node "${nodeId}" in loops.${loopName} has no connected edges`,
      });
    }
  }

  if (!hasIsolated && nodeIds.size > 1) {
    const startId = loop.nodes[0].id;
    const visited = new Set<string>([startId]);
    const queue = [startId];
    while (queue.length > 0) {
      const current = queue.shift()!;
      for (const next of adjacency.get(current) ?? []) {
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }
    if (visited.size < nodeIds.size) {
      issues.push({
        gameId,
        file: 'data.json',
        code: 'DISCONNECTED_GRAPH',
        message: `loops.${loopName} contains disconnected subgraphs`,
      });
    }
  }
}

function validateLocaleLoopParity(
  gameId: string,
  localeFile: string,
  loopName: 'core' | 'signature' | 'meta',
  rawLoop: RawLoop,
  localeLoop: LocaleLoopCopy,
  issues: ValidationIssue[],
): void {
  const expectedNodes = new Set(rawLoop.nodes.map((n) => n.id));
  const actualNodes = new Set(Object.keys(localeLoop.nodes));

  for (const nodeId of expectedNodes) {
    if (!actualNodes.has(nodeId)) {
      issues.push({
        gameId,
        file: localeFile,
        code: 'LOCALE_MISSING_NODE',
        message: `Missing node translation "${nodeId}" in loops.${loopName}`,
      });
    }
  }
  for (const nodeId of actualNodes) {
    if (!expectedNodes.has(nodeId)) {
      issues.push({
        gameId,
        file: localeFile,
        code: 'LOCALE_ORPHAN_NODE',
        message: `Orphan node translation "${nodeId}" not found in data.json loops.${loopName}`,
      });
    }
  }

  const expectedEdges = new Set(rawLoop.edges.map((e) => e.id));
  const actualEdges = new Set(Object.keys(localeLoop.edges));

  for (const edgeId of expectedEdges) {
    if (!actualEdges.has(edgeId)) {
      issues.push({
        gameId,
        file: localeFile,
        code: 'LOCALE_MISSING_EDGE',
        message: `Missing edge translation "${edgeId}" in loops.${loopName}`,
      });
    }
  }
  for (const edgeId of actualEdges) {
    if (!expectedEdges.has(edgeId)) {
      issues.push({
        gameId,
        file: localeFile,
        code: 'LOCALE_ORPHAN_EDGE',
        message: `Orphan edge translation "${edgeId}" not found in data.json loops.${loopName}`,
      });
    }
  }
}

export function validateContent(gamesRootDir: string): ValidationResult {
  const issues: ValidationIssue[] = [];

  if (!fs.existsSync(gamesRootDir)) {
    return {
      valid: false,
      gameCount: 0,
      issues: [
        {
          gameId: '*',
          file: gamesRootDir,
          code: 'MISSING_CONTENT_DIR',
          message: `Games directory does not exist: ${gamesRootDir}`,
        },
      ],
    };
  }

  const { validateGame, validateLocale } = createValidators();
  const entries = fs
    .readdirSync(gamesRootDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    const gameId = entry.name;
    const gameDir = path.join(gamesRootDir, gameId);
    const dataPath = path.join(gameDir, 'data.json');

    if (!fs.existsSync(dataPath)) {
      issues.push({
        gameId,
        file: 'data.json',
        code: 'MISSING_DATA_JSON',
        message: 'Game directory is missing required data.json',
      });
      continue;
    }

    let rawGame: RawGameData;
    try {
      rawGame = JSON.parse(fs.readFileSync(dataPath, 'utf8')) as RawGameData;
    } catch (error) {
      issues.push({
        gameId,
        file: 'data.json',
        code: 'INVALID_JSON',
        message: `Failed to parse JSON: ${error instanceof Error ? error.message : String(error)}`,
      });
      continue;
    }

    if (rawGame.id !== gameId) {
      issues.push({
        gameId,
        file: 'data.json',
        code: 'ID_MISMATCH',
        message: `Folder name "${gameId}" does not match data.json id "${rawGame.id}"`,
      });
    }

    const gameSchemaOk = validateGame(rawGame);
    if (!gameSchemaOk && validateGame.errors) {
      for (const err of validateGame.errors) {
        issues.push({
          gameId,
          file: 'data.json',
          code: 'SCHEMA_ERROR',
          message: `${err.instancePath || '/'} ${err.message ?? 'schema error'}`,
        });
      }
    }

    checkImageAsset(gameId, gameDir, rawGame.cover, MAX_COVER_BYTES, 'cover', issues);

    const verifiers = Array.isArray(rawGame.verifiedBy) ? rawGame.verifiedBy : [];
    if (rawGame.verification === 'verified' && verifiers.length === 0) {
      issues.push({
        gameId,
        file: 'data.json',
        code: 'VERIFIED_MISSING_VERIFIER',
        message:
          'verification is "verified" but verifiedBy must include at least one human verifier',
      });
    } else if (rawGame.verification === 'unverified' && verifiers.length > 0) {
      issues.push({
        gameId,
        file: 'data.json',
        code: 'UNVERIFIED_WITH_VERIFIER',
        message: 'verification is "unverified" so verifiedBy must be omitted or empty',
      });
    }

    if (rawGame.loops?.core) {
      validateLoopTopology(gameId, gameDir, 'core', rawGame.loops.core, issues);
    }
    if (rawGame.loops?.signature) {
      validateLoopTopology(gameId, gameDir, 'signature', rawGame.loops.signature, issues);
      if (rawGame.loops.signature.zoomFrom && rawGame.loops?.core) {
        const coreNodeIds = new Set(rawGame.loops.core.nodes.map((n) => n.id));
        if (!coreNodeIds.has(rawGame.loops.signature.zoomFrom)) {
          issues.push({
            gameId,
            file: 'data.json',
            code: 'INVALID_ZOOM_FROM',
            message: `loops.signature.zoomFrom "${rawGame.loops.signature.zoomFrom}" does not match any node in loops.core`,
          });
        }
      }
    }
    if (rawGame.loops?.meta) {
      validateLoopTopology(gameId, gameDir, 'meta', rawGame.loops.meta, issues);
    }

    const localesDir = path.join(gameDir, 'locales');
    if (!fs.existsSync(localesDir)) {
      issues.push({
        gameId,
        file: 'locales/',
        code: 'MISSING_LOCALES_DIR',
        message: 'Game directory is missing locales/ folder',
      });
      continue;
    }

    const localeFiles = fs
      .readdirSync(localesDir)
      .filter((name) => name.endsWith('.json'))
      .sort();

    if (localeFiles.length === 0) {
      issues.push({
        gameId,
        file: 'locales/',
        code: 'EMPTY_LOCALES_DIR',
        message: 'locales/ must contain at least one locale JSON file',
      });
      continue;
    }

    const expectedDefaultFile = `${rawGame.defaultLocale}.json`;
    if (rawGame.defaultLocale && !localeFiles.includes(expectedDefaultFile)) {
      issues.push({
        gameId,
        file: `locales/${expectedDefaultFile}`,
        code: 'MISSING_DEFAULT_LOCALE',
        message: `Missing defaultLocale file "${expectedDefaultFile}"`,
      });
    }

    for (const fileName of localeFiles) {
      const relFile = `locales/${fileName}`;
      const fullPath = path.join(localesDir, fileName);
      let localeData: RawLocaleData;
      try {
        localeData = JSON.parse(fs.readFileSync(fullPath, 'utf8')) as RawLocaleData;
      } catch (error) {
        issues.push({
          gameId,
          file: relFile,
          code: 'INVALID_JSON',
          message: `Failed to parse JSON: ${error instanceof Error ? error.message : String(error)}`,
        });
        continue;
      }

      const localeSchemaOk = validateLocale(localeData);
      if (!localeSchemaOk && validateLocale.errors) {
        for (const err of validateLocale.errors) {
          issues.push({
            gameId,
            file: relFile,
            code: 'LOCALE_SCHEMA_ERROR',
            message: `${err.instancePath || '/'} ${err.message ?? 'schema error'}`,
          });
        }
        continue;
      }

      if (rawGame.loops?.core) {
        validateLocaleLoopParity(
          gameId,
          relFile,
          'core',
          rawGame.loops.core,
          localeData.loops.core,
          issues,
        );
      }

      if (rawGame.loops?.signature) {
        if (!localeData.loops.signature) {
          issues.push({
            gameId,
            file: relFile,
            code: 'LOCALE_MISSING_SIGNATURE',
            message: 'data.json defines loops.signature, but locale file omits loops.signature',
          });
        } else {
          validateLocaleLoopParity(
            gameId,
            relFile,
            'signature',
            rawGame.loops.signature,
            localeData.loops.signature,
            issues,
          );
        }
      } else if (localeData.loops.signature) {
        issues.push({
          gameId,
          file: relFile,
          code: 'LOCALE_ORPHAN_SIGNATURE',
          message: 'data.json omits/nulls loops.signature, but locale file defines loops.signature',
        });
      }

      if (rawGame.loops?.meta) {
        if (!localeData.loops.meta) {
          issues.push({
            gameId,
            file: relFile,
            code: 'LOCALE_MISSING_META',
            message: 'data.json defines loops.meta, but locale file omits loops.meta',
          });
        } else {
          validateLocaleLoopParity(
            gameId,
            relFile,
            'meta',
            rawGame.loops.meta,
            localeData.loops.meta,
            issues,
          );
        }
      } else if (localeData.loops.meta) {
        issues.push({
          gameId,
          file: relFile,
          code: 'LOCALE_ORPHAN_META',
          message: 'data.json sets loops.meta to null, but locale file defines loops.meta',
        });
      }

      if (localeData.tags) {
        const declaredTags = new Set(rawGame.tags ?? []);
        for (const tagKey of Object.keys(localeData.tags)) {
          if (!declaredTags.has(tagKey)) {
            issues.push({
              gameId,
              file: relFile,
              code: 'LOCALE_ORPHAN_TAG',
              message: `Locale file translates tag "${tagKey}" which is not declared in data.json tags`,
            });
          }
        }
      }
    }
  }

  return {
    valid: issues.length === 0,
    gameCount: entries.length,
    issues,
  };
}
