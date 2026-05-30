local stock_key = KEYS[1]
local decrease_num = tonumber(ARGV[1])

if decrease_num == nil or decrease_num <= 0 then
    return 3
end

local exists = redis.call('EXISTS', stock_key)
if exists == 0 then
    return 2
end

local stock_value = redis.call('GET', stock_key)
if stock_value == false or stock_value == nil then
    return 2
end

local current_stock = tonumber(stock_value)
if current_stock == nil then
    return 4
end

if current_stock < decrease_num then
    return 1
end

redis.call('DECRBY', stock_key, decrease_num)
return 0
