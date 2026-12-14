#!/bin/bash

if [[ "$#" -ne 1 ]]; then
  echo "Usage: $0 <fruit>" >&2
  exit 1
fi

case "$1" in
  apple)
    echo "Red"
    ;;
  banana)
    echo "Yellow"
    ;;
  orange)
    echo "Orange"
    ;;
  grape)
    echo "Purple"
    ;;
  lemon)
    echo "Yellow"
    ;;
  strawberry)
    echo "Red"
    ;;
  *)
    echo "Unknown fruit: $1" >&2
    exit 1
    ;;
esac
