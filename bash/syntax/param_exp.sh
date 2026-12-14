#!/bin/bash
filepath="/home/user/report.tar.gz"

filename="${filepath##*/}"
# report.tar.gz (basename)
directory="${filepath%/*}"
# /home/user (dirname)
extension="${filename##*.}"
# gz
basename="${filename%%.*}"
# report

text="hello world world"

# Replace first match
echo "${text/world/bash}"
# hello bash world

# Replace all matches
echo "${text//world/bash}"
# hello bash bash

# Delete (replace with nothing)
echo "${text// /}"
# helloworldworld
