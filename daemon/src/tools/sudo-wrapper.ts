/**
 * The `sudo` a whole-computer command finds first on its PATH (askpass.ts). It runs the real one with
 * `-A -k`, so every sudo asks the owner in the app, and drops `-n`/`--non-interactive`: models add it
 * so a password question cannot hang the command, but with it sudo fails at once without asking, and
 * asking in the app never waits on a terminal.
 *
 * Only sudo's own options are looked at, the way sudo reads them: up to `--` or the first word that
 * is not an option. In a group of short options (`-nE`) only `n` is dropped, up to the first option
 * that takes a value (`-un` is user "n").
 */

/** sudo's short options that take a value, in the next word or the rest of their group. */
const VALUED = 'aCcDgpRrTtUu';
/** Long options that take a value in the next word when it is not given with `=`. */
const VALUED_LONG = [
  'auth-type',
  'chdir',
  'chroot',
  'close-from',
  'command-timeout',
  'group',
  'login-class',
  'other-user',
  'prompt',
  'role',
  'type',
  'user',
];

const quote = (text: string) => `'${text.replaceAll("'", `'\\''`)}'`;

/** The wrapper script, for the real sudo at `sudo`. */
export const sudoWrapper = (sudo: string) => `#!/bin/sh
# Crewstead: asks for sudo's password in the app; drops -n, which would stop it asking.
count=$#
options=1
value=
while [ "$count" -gt 0 ]; do
  word=$1
  shift
  count=$((count - 1))
  if [ -n "$value" ]; then
    value=
  elif [ "$options" = 1 ]; then
    case $word in
      --) options=0 ;;
      --non-interactive) continue ;;
      ${VALUED_LONG.map((name) => `--${name}`).join('|')}) value=1 ;;
      --*) ;;
      -?*)
        rest=\${word#-}
        kept=-
        while [ -n "$rest" ]; do
          letter=\${rest%"\${rest#?}"}
          rest=\${rest#?}
          case $letter in
            n) continue ;;
            h) kept=$kept$letter$rest; break ;;
            [${VALUED}])
              kept=$kept$letter$rest
              [ -z "$rest" ] && value=1
              break ;;
          esac
          kept=$kept$letter
        done
        [ "$kept" = - ] && continue
        word=$kept ;;
      *) options=0 ;;
    esac
  fi
  set -- "$@" "$word"
done
exec ${quote(sudo)} -A -k "$@"
`;
