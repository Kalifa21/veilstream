// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity 0.8.24;

import {FHE, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// Minimal ERC-7984 surface this contract needs.
interface IConfidentialToken {
    function confidentialTransferFrom(address from, address to, euint64 amount) external returns (euint64);
}

contract ConfidentialPayroll is ZamaBscConfig {
    struct Stream {
        address employer;
        address employee;
        uint64 lastCheckpoint;
        bool active;
        euint64 rate; // token base units per second
        euint64 banked; // earned before lastCheckpoint, not yet paid
        euint64 totalClaimed; // actually transferred
    }

    // MAX_RATE * MAX_ELAPSED stays far below the uint64 limit.
    uint64 public constant MAX_RATE = 1_000_000_000;
    uint64 public constant MAX_ELAPSED = 365 days;

    IConfidentialToken public immutable confidentialToken;
    uint256 public streamCount;
    mapping(uint256 => Stream) private _streams;

    event StreamCreated(uint256 indexed streamId, address indexed employer, address indexed employee);
    event StreamActiveSet(uint256 indexed streamId, bool active);
    event Claimed(uint256 indexed streamId, address indexed employee);

    error ZeroAddress();
    error NotEmployee();
    error NotEmployer();
    error UnchangedState();

    constructor(address _confidentialToken) {
        if (_confidentialToken == address(0)) revert ZeroAddress();
        confidentialToken = IConfidentialToken(_confidentialToken);
    }

    /// Never touches the token.
    function createStream(address employee, externalEuint64 encryptedRate, bytes calldata inputProof)
        external
        returns (uint256 streamId)
    {
        if (employee == address(0)) revert ZeroAddress();
        euint64 rate = FHE.min(FHE.fromExternal(encryptedRate, inputProof), MAX_RATE);

        streamId = streamCount++;
        Stream storage s = _streams[streamId];
        s.employer = msg.sender;
        s.employee = employee;
        s.lastCheckpoint = uint64(block.timestamp);
        s.active = true;
        s.rate = rate;
        s.banked = FHE.asEuint64(0);
        s.totalClaimed = FHE.asEuint64(0);

        _share(s.rate, s);
        _share(s.banked, s);
        _share(s.totalClaimed, s);
        emit StreamCreated(streamId, msg.sender, employee);
    }

    /// Works on paused streams too, so earned pay is never locked.
    function claim(uint256 streamId) external {
        Stream storage s = _streams[streamId];
        if (msg.sender != s.employee) revert NotEmployee();

        euint64 payableAmount = _accrued(s);
        s.lastCheckpoint = uint64(block.timestamp);

        FHE.allowTransient(payableAmount, address(confidentialToken));
        euint64 sent = confidentialToken.confidentialTransferFrom(s.employer, s.employee, payableAmount);

        // The token sends 0 instead of reverting when funds are short.
        s.banked = FHE.sub(payableAmount, sent);
        s.totalClaimed = FHE.add(s.totalClaimed, sent);
        _share(s.banked, s);
        _share(s.totalClaimed, s);
        emit Claimed(streamId, msg.sender);
    }

    function setStreamActive(uint256 streamId, bool active) external {
        Stream storage s = _streams[streamId];
        if (msg.sender != s.employer) revert NotEmployer();
        if (active == s.active) revert UnchangedState();

        if (!active) {
            s.banked = _accrued(s);
            _share(s.banked, s);
        }
        s.lastCheckpoint = uint64(block.timestamp);
        s.active = active;
        emit StreamActiveSet(streamId, active);
    }

    function getStreamMeta(uint256 streamId)
        external
        view
        returns (address employer, address employee, uint64 lastCheckpoint, bool active)
    {
        Stream storage s = _streams[streamId];
        return (s.employer, s.employee, s.lastCheckpoint, s.active);
    }

    function getStreamHandles(uint256 streamId)
        external
        view
        returns (euint64 rate, euint64 banked, euint64 totalClaimed)
    {
        Stream storage s = _streams[streamId];
        return (s.rate, s.banked, s.totalClaimed);
    }

    function _accrued(Stream storage s) private returns (euint64) {
        uint64 elapsed = s.active ? uint64(block.timestamp) - s.lastCheckpoint : 0;
        if (elapsed > MAX_ELAPSED) elapsed = MAX_ELAPSED;
        return FHE.add(s.banked, FHE.mul(s.rate, elapsed));
    }

    function _share(euint64 value, Stream storage s) private {
        FHE.allowThis(value);
        FHE.allow(value, s.employer);
        FHE.allow(value, s.employee);
    }
}
