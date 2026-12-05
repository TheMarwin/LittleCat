// Small git helpers shared by the release scripts. Everything degrades gracefully when there is no
// git repository or no tags (e.g. a zip download), so the build never fails because of them.
import { execFileSync } from 'node:child_process'

function git(args) {
  try { return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() }
  catch { return '' }
}

/** True when a tag like v1.0.2 already exists. */
export function tagExists(tag) {
  return git(['rev-parse', '-q', '--verify', `refs/tags/${tag}`]) !== ''
}

/** Newest v* tag reachable from `ref` (or '' when there is none). */
export function previousTag(ref = 'HEAD') {
  return git(['describe', '--tags', '--abbrev=0', '--match', 'v*', ref])
}

/** Commit subjects since `from` (all history when from is empty), newest first, merges skipped. */
export function commitSubjects(from) {
  const range = from ? `${from}..HEAD` : 'HEAD'
  return git(['log', range, '--no-merges', '--pretty=%s'])
    .split('\n').map((s) => s.trim()).filter(Boolean)
}
