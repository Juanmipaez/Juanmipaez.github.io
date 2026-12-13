-- Pandoc filter used by scripts/notes/import.mjs.
-- remark-math (the site's Markdown pipeline) only renders $$…$$ as a display
-- equation when the $$ fences sit on their own lines. Pandoc writes display
-- math inline inside the paragraph, so split paragraphs around it and emit
-- each display equation as its own raw block.

local function split(blocks_ctor, inlines)
  local out, cur = {}, {}
  local function flush()
    -- drop leading/trailing spaces and soft breaks left around the equation
    while #cur > 0 and (cur[1].t == 'Space' or cur[1].t == 'SoftBreak' or cur[1].t == 'LineBreak') do table.remove(cur, 1) end
    while #cur > 0 and (cur[#cur].t == 'Space' or cur[#cur].t == 'SoftBreak' or cur[#cur].t == 'LineBreak') do table.remove(cur) end
    if #cur > 0 then table.insert(out, blocks_ctor(cur)) end
    cur = {}
  end
  local found = false
  for _, el in ipairs(inlines) do
    if el.t == 'Math' and el.mathtype == 'DisplayMath' then
      found = true
      flush()
      local body = el.text:gsub('^%s+', ''):gsub('%s+$', '')
      table.insert(out, pandoc.RawBlock('markdown', '$$\n' .. body .. '\n$$'))
    else
      table.insert(cur, el)
    end
  end
  if not found then return nil end
  flush()
  return out
end

function Para(el) return split(pandoc.Para, el.content) end
function Plain(el) return split(pandoc.Plain, el.content) end
